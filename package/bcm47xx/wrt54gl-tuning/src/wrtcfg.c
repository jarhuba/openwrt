/*
 * wrtcfg - Atomic dual-slot (A/B) 2x64 KiB NOR flash config store for WRT54GL
 * Replaces JFFS2 (320 KiB + ~80 KiB kernel code) with two end-anchored 64 KiB
 * raw MTD slots in rootfs_data, CRC32-verified, flock-serialized, and
 * power-loss safe.
 */
#include <errno.h>
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/file.h>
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

struct __attribute__((packed)) cfg_hdr {
	uint8_t magic[4];
	uint32_t seq;
	uint32_t len;
	uint32_t crc;
};

_Static_assert(sizeof(struct cfg_hdr) == HDR_SIZE, "cfg_hdr size mismatch");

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

static int pread_full(int fd, void *buf, size_t len, off_t off)
{
	uint8_t *p = buf;
	size_t done = 0;

	while (done < len) {
		ssize_t n = pread(fd, p + done, len - done, off + (off_t)done);
		if (n < 0) {
			if (errno == EINTR)
				continue;
			return -1;
		}
		if (n == 0)
			return -1;
		done += (size_t)n;
	}
	return 0;
}

static int pwrite_full(int fd, const void *buf, size_t len, off_t off)
{
	const uint8_t *p = buf;
	size_t done = 0;

	while (done < len) {
		ssize_t n = pwrite(fd, p + done, len - done, off + (off_t)done);
		if (n < 0) {
			if (errno == EINTR)
				continue;
			return -1;
		}
		if (n == 0)
			return -1;
		done += (size_t)n;
	}
	return 0;
}

static int write_full(int fd, const void *buf, size_t len)
{
	const uint8_t *p = buf;
	size_t done = 0;

	while (done < len) {
		ssize_t n = write(fd, p + done, len - done);
		if (n < 0) {
			if (errno == EINTR)
				continue;
			return -1;
		}
		if (n == 0)
			return -1;
		done += (size_t)n;
	}
	return 0;
}

static int read_stdin_all(uint8_t *buf, size_t max_len, size_t *out_len)
{
	size_t total = 0;

	while (total < max_len) {
		ssize_t n = read(STDIN_FILENO, buf + total, max_len - total);
		if (n < 0) {
			if (errno == EINTR)
				continue;
			perror("read stdin");
			return -1;
		}
		if (n == 0)
			break;
		total += (size_t)n;
	}
	if (total == max_len) {
		uint8_t extra;
		ssize_t n;
		do {
			n = read(STDIN_FILENO, &extra, 1);
		} while (n < 0 && errno == EINTR);
		if (n < 0) {
			perror("read stdin");
			return -1;
		}
		if (n > 0) {
			fprintf(stderr, "wrtcfg: payload exceeds %zu bytes\n", max_len);
			return -1;
		}
	}
	if (total == 0) {
		fprintf(stderr, "wrtcfg: empty payload\n");
		return -1;
	}
	*out_len = total;
	return 0;
}

static int acquire_lock(int exclusive)
{
	int lfd = open("/var/lock/wrtcfg.lock", O_CREAT | O_RDWR, 0600);
	if (lfd < 0)
		lfd = open("/tmp/wrtcfg.lock", O_CREAT | O_RDWR, 0600);
	if (lfd < 0)
		return -1;

	while (flock(lfd, exclusive ? LOCK_EX : LOCK_SH) < 0) {
		if (errno == EINTR)
			continue;
		close(lfd);
		return -1;
	}
	return lfd;
}

static int find_mtd_dev(const char *part_name, char *devpath, size_t devlen,
			uint32_t *size_out, uint32_t *erasesize_out)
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
				if (erasesize_out)
					*erasesize_out = esz;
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
	if (pread_full(fd, hdr, HDR_SIZE, off) < 0)
		return 0;
	if (hdr->magic[0] != MAGIC_0 || hdr->magic[1] != MAGIC_1 ||
	    hdr->magic[2] != MAGIC_2 || hdr->magic[3] != MAGIC_3)
		return 0;
	if (hdr->seq == 0 || hdr->seq == 0xffffffffU ||
	    hdr->len == 0 || hdr->len > MAX_PAYLOAD)
		return 0;
	if (pread_full(fd, buf, hdr->len, off + HDR_SIZE) < 0)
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
	/* Best-effort unlock for CFI flash sectors locked by bootloader */
	(void)ioctl(fd, MEMUNLOCK, &ei);
	return ioctl(fd, MEMERASE, &ei);
}

int main(int argc, char **argv)
{
	char devpath[32];
	uint32_t mtd_size = 0, erasesize = 0;
	uint32_t off_a, off_b;
	int fd = -1, lfd = -1, rc = 1;
	int is_status, is_dump, is_erase, is_write, rw;
	uint8_t *slotbuf = NULL, *inbuf = NULL;
	size_t total = 0;

	if (argc < 2) {
		fprintf(stderr, "Usage: wrtcfg <dump|write|status|erase>\n");
		return 1;
	}

	is_status = (strcmp(argv[1], "status") == 0);
	is_dump = (strcmp(argv[1], "dump") == 0);
	is_erase = (strcmp(argv[1], "erase") == 0);
	is_write = (strcmp(argv[1], "write") == 0);
	if (!is_status && !is_dump && !is_erase && !is_write) {
		fprintf(stderr, "Usage: wrtcfg <dump|write|status|erase>\n");
		return 1;
	}

	/* Read and validate stdin before locking or opening MTD on write */
	if (is_write) {
		inbuf = malloc(MAX_PAYLOAD);
		if (!inbuf) {
			fprintf(stderr, "wrtcfg: out of memory\n");
			return 1;
		}
		if (read_stdin_all(inbuf, MAX_PAYLOAD, &total) < 0)
			goto out;
	}

	if (find_mtd_dev("rootfs_data", devpath, sizeof(devpath), &mtd_size, &erasesize) < 0) {
		fprintf(stderr, "wrtcfg: rootfs_data MTD partition not found\n");
		goto out;
	}
	if (erasesize == 0 || (SLOT_SIZE % erasesize) != 0) {
		fprintf(stderr, "wrtcfg: unsupported MTD erasesize %u\n", erasesize);
		goto out;
	}
	if (mtd_size < 2 * SLOT_SIZE || (mtd_size % SLOT_SIZE) != 0) {
		fprintf(stderr, "wrtcfg: invalid rootfs_data size (%u B)\n", mtd_size);
		goto out;
	}

	/*
	 * Anchor Slot A and Slot B to the END of rootfs_data so their physical
	 * flash addresses stay fixed (last 128 KiB before nvram) even if
	 * firmware size shrinks/grows by an eraseblock across upgrades.
	 */
	off_a = mtd_size - 2 * SLOT_SIZE;
	off_b = mtd_size - SLOT_SIZE;

	rw = (is_write || is_erase);
	lfd = acquire_lock(rw);
	if (lfd < 0 && rw) {
		perror("wrtcfg lock");
		goto out;
	}

	fd = open(devpath, rw ? (O_RDWR | O_SYNC) : O_RDONLY);
	if (fd < 0) {
		perror(devpath);
		goto out;
	}

	if (is_erase) {
		int r1 = erase_slot(fd, off_a);
		int r2 = erase_slot(fd, off_b);
		if (r1 < 0 || r2 < 0)
			perror("MEMERASE");
		else
			rc = 0;
		goto out;
	}

	slotbuf = malloc(MAX_PAYLOAD);
	if (!slotbuf) {
		fprintf(stderr, "wrtcfg: out of memory\n");
		goto out;
	}

	struct cfg_hdr ha, hb;
	int ok_a = read_slot(fd, (off_t)off_a, &ha, slotbuf);
	int ok_b = read_slot(fd, (off_t)off_b, &hb, slotbuf);
	int active = -1;

	if (ok_a && ok_b)
		active = (ha.seq >= hb.seq) ? 0 : 1;
	else if (ok_a)
		active = 0;
	else if (ok_b)
		active = 1;

	if (is_status) {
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
		rc = 0;
		goto out;
	}

	if (is_dump) {
		if (active < 0) {
			rc = 2;
			goto out;
		}
		uint32_t len = (active == 0) ? ha.len : hb.len;
		/* If slot B was read after slot A (or attempted), reload A into slotbuf */
		if (active == 0) {
			struct cfg_hdr tmp;
			if (!read_slot(fd, (off_t)off_a, &tmp, slotbuf) || tmp.crc != ha.crc)
				goto out;
		}
		if (write_full(STDOUT_FILENO, slotbuf, len) == 0)
			rc = 0;
		goto out;
	}

	/* is_write */
	uint32_t crc = crc32_calc(inbuf, total);
	if (active >= 0) {
		struct cfg_hdr *ah = (active == 0) ? &ha : &hb;
		if (ah->len == total && ah->crc == crc) {
			int same = 1;
			if (active == 0) {
				struct cfg_hdr tmp;
				same = read_slot(fd, (off_t)off_a, &tmp, slotbuf);
			}
			if (same && memcmp(inbuf, slotbuf, total) == 0) {
				rc = 0;
				goto out;
			}
		}
	}

	uint32_t active_seq = (active == 0) ? ha.seq : (active == 1 ? hb.seq : 0);
	if (active_seq >= 0xfffffffeU) {
		fprintf(stderr, "wrtcfg: sequence counter exhausted\n");
		goto out;
	}
	int target = (active == 0) ? 1 : 0;
	uint32_t new_seq = active_seq + 1;
	uint32_t toff = target ? off_b : off_a;

	struct cfg_hdr nh;
	nh.magic[0] = MAGIC_0;
	nh.magic[1] = MAGIC_1;
	nh.magic[2] = MAGIC_2;
	nh.magic[3] = MAGIC_3;
	nh.seq = new_seq;
	nh.len = (uint32_t)total;
	nh.crc = crc;

	if (erase_slot(fd, toff) < 0) {
		perror("MEMERASE");
		goto out;
	}
	if (pwrite_full(fd, inbuf, total, (off_t)toff + HDR_SIZE) < 0) {
		perror("pwrite payload");
		goto out;
	}
	if (pwrite_full(fd, &nh, HDR_SIZE, (off_t)toff) < 0) {
		perror("pwrite header");
		goto out;
	}
	fsync(fd);

	/* Verify written slot byte-for-byte */
	struct cfg_hdr vh;
	if (!read_slot(fd, (off_t)toff, &vh, slotbuf) ||
	    vh.seq != new_seq || vh.len != total || vh.crc != crc ||
	    memcmp(slotbuf, inbuf, total) != 0) {
		fprintf(stderr, "wrtcfg: verify failed on slot %c\n", target ? 'B' : 'A');
		goto out;
	}
	fprintf(stderr, "wrtcfg: saved %zu B to slot %c (seq=%u)\n",
		total, target ? 'B' : 'A', new_seq);
	rc = 0;

out:
	free(slotbuf);
	free(inbuf);
	if (fd >= 0)
		close(fd);
	if (lfd >= 0)
		close(lfd);
	return rc;
}
