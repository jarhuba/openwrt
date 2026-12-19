/*
 * wrtcfg - Atomic dual-slot (A/B) 2x64 KiB NOR flash config store for WRT54GL
 * Replaces JFFS2 (320 KiB + ~80 KiB kernel code) with two 64 KiB raw MTD slots
 * in rootfs_data, CRC32-verified and power-loss safe.
 */
#include <errno.h>
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <unistd.h>
#include <mtd/mtd-user.h>

#define SLOT_SIZE	65536U
#define HDR_SIZE	16U
#define MAX_PAYLOAD	(SLOT_SIZE - HDR_SIZE)
#define MAGIC_0		'W'
#define MAGIC_1		'C'
#define MAGIC_2		'F'
#define MAGIC_3		'G'

struct cfg_hdr {
	uint8_t magic[4];
	uint32_t seq;
	uint32_t len;
	uint32_t crc;
};

static uint32_t crc32_calc(const uint8_t *buf, size_t len)
{
	uint32_t crc = 0xffffffffU;
	size_t i;
	int b;

	for (i = 0; i < len; i++) {
		crc ^= buf[i];
		for (b = 0; b < 8; b++)
			crc = (crc >> 1) ^ (0xedb88320U & (uint32_t)(-(int32_t)(crc & 1U)));
	}
	return ~crc;
}

static int find_mtd_dev(const char *part_name, char *devpath, size_t devlen, uint32_t *size_out)
{
	FILE *f = fopen("/proc/mtd", "r");
	char line[256];

	if (!f)
		return -1;
	while (fgets(line, sizeof(line), f)) {
		unsigned int idx, sz, esz;
		char name[64];
		if (sscanf(line, "mtd%u: %x %x \"%63[^\"]\"", &idx, &sz, &esz, name) == 4) {
			if (strcmp(name, part_name) == 0) {
				snprintf(devpath, devlen, "/dev/mtd%u", idx);
				if (size_out)
					*size_out = sz;
				fclose(f);
				return 0;
			}
		}
	}
	fclose(f);
	return -1;
}

static int read_slot(int fd, off_t off, struct cfg_hdr *hdr, uint8_t *buf)
{
	if (pread(fd, hdr, HDR_SIZE, off) != HDR_SIZE)
		return 0;
	if (hdr->magic[0] != MAGIC_0 || hdr->magic[1] != MAGIC_1 ||
	    hdr->magic[2] != MAGIC_2 || hdr->magic[3] != MAGIC_3)
		return 0;
	if (hdr->seq == 0 || hdr->len == 0 || hdr->len > MAX_PAYLOAD)
		return 0;
	if (pread(fd, buf, hdr->len, off + HDR_SIZE) != (ssize_t)hdr->len)
		return 0;
	if (crc32_calc(buf, hdr->len) != hdr->crc)
		return 0;
	return 1;
}

static int erase_slot(int fd, uint32_t off)
{
	struct erase_info_user ei;
	ei.start = off;
	ei.length = SLOT_SIZE;
	return ioctl(fd, MEMERASE, &ei);
}

int main(int argc, char **argv)
{
	char devpath[32];
	uint32_t mtd_size = 0;
	int fd, ok_a, ok_b, active = -1;
	struct cfg_hdr ha, hb;
	static uint8_t buf_a[MAX_PAYLOAD], buf_b[MAX_PAYLOAD], inbuf[MAX_PAYLOAD];

	if (argc < 2) {
		fprintf(stderr, "Usage: wrtcfg <dump|write|status|erase>\n");
		return 1;
	}
	if (find_mtd_dev("rootfs_data", devpath, sizeof(devpath), &mtd_size) < 0) {
		fprintf(stderr, "wrtcfg: rootfs_data MTD partition not found\n");
		return 1;
	}
	if (mtd_size < 2 * SLOT_SIZE) {
		fprintf(stderr, "wrtcfg: rootfs_data too small (%u B < 131072 B)\n", mtd_size);
		return 1;
	}

	int rw = (strcmp(argv[1], "write") == 0 || strcmp(argv[1], "erase") == 0);
	fd = open(devpath, rw ? O_RDWR : O_RDONLY);
	if (fd < 0) {
		perror(devpath);
		return 1;
	}

	ok_a = read_slot(fd, 0, &ha, buf_a);
	ok_b = read_slot(fd, SLOT_SIZE, &hb, buf_b);
	if (ok_a && ok_b)
		active = (ha.seq >= hb.seq) ? 0 : 1;
	else if (ok_a)
		active = 0;
	else if (ok_b)
		active = 1;

	if (strcmp(argv[1], "status") == 0) {
		printf("mtd=%s size=%u active=%s\n", devpath, mtd_size,
		       active == 0 ? "A" : (active == 1 ? "B" : "none"));
		if (ok_a)
			printf("slot_a=valid seq=%u used=%u max=%u crc=%08x\n",
			       ha.seq, ha.len, MAX_PAYLOAD, ha.crc);
		else
			printf("slot_a=empty\n");
		if (ok_b)
			printf("slot_b=valid seq=%u used=%u max=%u crc=%08x\n",
			       hb.seq, hb.len, MAX_PAYLOAD, hb.crc);
		else
			printf("slot_b=empty\n");
		close(fd);
		return 0;
	}

	if (strcmp(argv[1], "dump") == 0) {
		if (active < 0) {
			close(fd);
			return 2;
		}
		const uint8_t *p = (active == 0) ? buf_a : buf_b;
		uint32_t len = (active == 0) ? ha.len : hb.len;
		size_t written = 0;
		while (written < len) {
			ssize_t n = write(STDOUT_FILENO, p + written, len - written);
			if (n <= 0) {
				close(fd);
				return 1;
			}
			written += (size_t)n;
		}
		close(fd);
		return 0;
	}

	if (strcmp(argv[1], "erase") == 0) {
		int r1 = erase_slot(fd, 0);
		int r2 = erase_slot(fd, SLOT_SIZE);
		close(fd);
		return (r1 == 0 && r2 == 0) ? 0 : 1;
	}

	if (strcmp(argv[1], "write") == 0) {
		size_t total = 0;
		ssize_t n;
		while ((n = read(STDIN_FILENO, inbuf + total, MAX_PAYLOAD - total)) > 0) {
			total += (size_t)n;
			if (total == MAX_PAYLOAD) {
				uint8_t extra;
				if (read(STDIN_FILENO, &extra, 1) > 0) {
					fprintf(stderr, "wrtcfg: payload exceeds %u bytes\n", MAX_PAYLOAD);
					close(fd);
					return 1;
				}
				break;
			}
		}
		if (total == 0) {
			fprintf(stderr, "wrtcfg: empty payload\n");
			close(fd);
			return 1;
		}

		uint32_t crc = crc32_calc(inbuf, total);
		if (active == 0 && ha.len == total && ha.crc == crc) {
			close(fd);
			return 0;
		}
		if (active == 1 && hb.len == total && hb.crc == crc) {
			close(fd);
			return 0;
		}

		int target = (active == 0) ? 1 : 0;
		uint32_t new_seq = (active == 0 ? ha.seq : (active == 1 ? hb.seq : 0)) + 1;
		off_t toff = (off_t)target * SLOT_SIZE;

		struct cfg_hdr nh;
		nh.magic[0] = MAGIC_0;
		nh.magic[1] = MAGIC_1;
		nh.magic[2] = MAGIC_2;
		nh.magic[3] = MAGIC_3;
		nh.seq = new_seq;
		nh.len = (uint32_t)total;
		nh.crc = crc;

		if (erase_slot(fd, (uint32_t)toff) < 0) {
			perror("MEMERASE");
			close(fd);
			return 1;
		}
		if (pwrite(fd, inbuf, total, toff + HDR_SIZE) != (ssize_t)total) {
			perror("pwrite payload");
			close(fd);
			return 1;
		}
		if (pwrite(fd, &nh, HDR_SIZE, toff) != HDR_SIZE) {
			perror("pwrite header");
			close(fd);
			return 1;
		}
		fsync(fd);

		/* Verify written slot */
		struct cfg_hdr vh;
		if (!read_slot(fd, toff, &vh, buf_a) || vh.seq != new_seq || vh.crc != crc) {
			fprintf(stderr, "wrtcfg: verify failed on slot %c\n", target ? 'B' : 'A');
			close(fd);
			return 1;
		}
		fprintf(stderr, "wrtcfg: saved %zu B to slot %c (seq=%u)\n",
			total, target ? 'B' : 'A', new_seq);
		close(fd);
		return 0;
	}

	close(fd);
	return 1;
}
