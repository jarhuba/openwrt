# Annapurna Labs `al_crypto` Hardware Crypto Benchmarks (Netgear R9000, Linux 6.18)

Measured on live **Netgear Nighthawk X10 R9000** hardware running OpenWrt `main` (Linux `6.18.68`):

- **SoC / CPU:** Annapurna Labs Alpine **AL314** (Quad-core ARMv7 Cortex-A15 @ 1.7 GHz, NEON/VFPv4, no ARMv8 Crypto Extensions)
- **Crypto Engine:** Integrated PCIe SSM UDMA crypto accelerator `0000:00:04.0` (`1c36:0011`, class `0x100000`), 4 DMA channels (`chan0`–`chan2` crypto/auth + `chan3` CRC32C), 5 MSI-X vectors (`group-d` + `comp-0..3`)
- **Driver:** `kmod-crypto-hw-alpine` (`al_crypto.ko`, 22 registered algorithms at `priority=300`: `cbc/ecb/ctr(aes)`, `cbc/ecb(des/des3_ede)`, `md5`, `sha1`, `sha256`, `sha384`, `sha512`, `hmac(...)`, `authenc(hmac(sha1/256/384/512),cbc(aes))`, `crc32c`)

---

## 1. Correctness & Stability Verification

All tests compared hardware `al_crypto` outputs bit-for-bit against software CPU implementations on Linux `6.18.68`:

- **102 / 102** hash, CRC32C, HMAC, and skcipher vectors (`md5`, `sha1`, `sha256`, `sha384`, `sha512`, `crc32c`, `hmac(md5/sha1/256/384/512)`, `cbc/ecb/ctr(aes)` 128/192/256-bit, `cbc/ecb(des3_ede)`, lengths `0 B .. 64 KiB` plus `128 KiB` `>U16_MAX` chunk-split tests) — **0 mismatches**.
- **80 / 80** AEAD vectors (`authenc(hmac(sha1/256/384/512),cbc(aes))`, 128/256-bit keys, truncated 12 B & full tags, `16 B .. 16 KiB` payloads, including 1-bit tampered-tag rejection with `-EBADMSG`) — **0 mismatches**.
- **OpenSSL `AF_ALG` cross-check:** `256 KiB` random payload encrypted with `openssl enc -engine afalg` and decrypted in software for `aes-128-cbc`, `aes-192-cbc`, `aes-256-cbc` — **PASS**.
- **Kernel `tcrypt` self-tests:** `mode=100..104, 155` + full 4-minute speed/stress run + repeated `rmmod`/`modprobe` — **0 errors, 0 `dmesg` warnings**.

---

## 2. Kernel-Space Benchmarks (`tcrypt`)

Directly reflects in-kernel crypto consumers (**IPsec / XFRM, `dm-crypt`, `ksmbd`**, zero userspace syscall overhead). Values are decimal MB/s (`1 MB = 1,000,000 B`).

### Symmetric Ciphers (`tcrypt mode=600 sec=1`)

| Algorithm & Block Size | CPU (`neonbs`, 1 core) | HW `al_crypto` (`num_mb=1` sync) | HW `al_crypto` (`num_mb=16` async) | Speedup (async vs CPU) |
|---|---:|---:|---:|---:|
| **AES-128-CBC enc — 1024 B** | 59.3 MB/s | 77.4 MB/s | **502.1 MB/s** | **8.5×** |
| **AES-128-CBC enc — 1424 B (IPsec MTU)** | 60.1 MB/s | 109.6 MB/s | **689.0 MB/s** | **11.5×** |
| **AES-128-CBC enc — 4096 B** | 60.3 MB/s | 251.4 MB/s | **847.9 MB/s (6.78 Gbps)** | **14.1×** |
| **AES-128-CBC dec — 1424 B (IPsec MTU)** | 90.0 MB/s | 98.2 MB/s | **611.2 MB/s** | **6.8×** |
| **AES-128-CBC dec — 4096 B** | 98.6 MB/s | 238.6 MB/s | **836.5 MB/s (6.69 Gbps)** | **8.5×** |
| **AES-256-CBC enc — 1424 B (IPsec MTU)** | 47.9 MB/s | — | **533.8 MB/s** | **11.1×** |
| **AES-256-CBC enc — 4096 B** | 48.8 MB/s | — | **657.3 MB/s (5.26 Gbps)** | **13.5×** |
| **AES-256-CBC dec — 1424 B (IPsec MTU)** | 66.1 MB/s | — | **567.0 MB/s** | **8.6×** |
| **AES-256-CBC dec — 4096 B** | 71.8 MB/s | — | **661.5 MB/s (5.29 Gbps)** | **9.2×** |
| **AES-256-CTR enc — 1420 B** | 78.7 MB/s | — | **299.9 MB/s** | **3.8×** |
| **AES-256-CTR enc — 4096 B** | 85.7 MB/s | — | **846.3 MB/s (6.77 Gbps)** | **9.9×** |
| **AES-256-CTR dec — 4096 B** | 85.3 MB/s | — | **858.7 MB/s (6.87 Gbps)** | **10.1×** |

### Hashes & Checksums (`tcrypt mode=400 sec=1`, single-shot 1 update)

| Algorithm & Block Size | CPU (`-lib`, 1 core) | HW `al_crypto` | Speedup |
|---|---:|---:|---:|
| **SHA-256 — 2048 B** | 132.6 MB/s | **137.3 MB/s** | **1.04×** |
| **SHA-256 — 4096 B** | 136.9 MB/s | **235.0 MB/s** | **1.72×** |
| **SHA-256 — 8192 B** | 137.9 MB/s | **348.6 MB/s** | **2.53×** |
| **SHA-512 — 2048 B** | 99.3 MB/s | **149.4 MB/s** | **1.50×** |
| **SHA-512 — 4096 B** | 103.5 MB/s | **266.9 MB/s** | **2.58×** |
| **SHA-512 — 8192 B** | 105.8 MB/s | **445.3 MB/s** | **4.21×** |
| **CRC32C — 2048 B** | 187.2 MB/s | 162.9 MB/s | 0.87× |
| **CRC32C — 4096 B** | 187.7 MB/s | **313.5 MB/s** | **1.67×** |
| **CRC32C — 8192 B** | 187.3 MB/s | **558.8 MB/s** | **2.98×** |

---

## 3. Userspace Benchmarks (`openssl speed -elapsed`)

Measured using **`-elapsed` (real wall-clock time)** rather than OpenSSL's default CPU-time mode (which artificially inflates offload numbers while the CPU sleeps waiting for DMA).

| Mode & Cipher | 16 B | 64 B | 256 B | 1024 B | 8192 B | 16384 B | 16 KiB Speedup |
|---|---:|---:|---:|---:|---:|---:|---:|
| **CPU NEON (1T) — `AES-128-CBC`** | 62.0 MB/s | 74.9 MB/s | 80.8 MB/s | 82.4 MB/s | 82.9 MB/s | 82.9 MB/s | 1.0× |
| **HW `AF_ALG` (1T) — `AES-128-CBC`** | 0.48 MB/s | 1.90 MB/s | 7.60 MB/s | 29.0 MB/s | **178.7 MB/s** | **255.6 MB/s** | **3.08×** |
| **CPU NEON (1T) — `AES-256-CBC`** | 49.0 MB/s | 57.3 MB/s | 60.8 MB/s | 61.7 MB/s | 62.0 MB/s | 61.5 MB/s | 1.0× |
| **HW `AF_ALG` (1T) — `AES-256-CBC`** | 0.48 MB/s | 1.76 MB/s | 7.61 MB/s | 29.6 MB/s | **162.2 MB/s** | **244.8 MB/s** | **3.98×** |
| **CPU NEON (4T `-multi 4`) — `AES-256-CBC`** | 180.3 MB/s | 219.5 MB/s | 230.9 MB/s | 237.2 MB/s | 237.8 MB/s | 234.3 MB/s | 1.0× |
| **HW `AF_ALG` (4T `-multi 4`) — `AES-256-CBC`** | 1.30 MB/s | 5.14 MB/s | 21.3 MB/s | 82.0 MB/s | **479.7 MB/s** | **687.7 MB/s (5.5 Gbps)** | **2.93×** |

> **Practical takeaway on `AF_ALG`:** Every userspace `AF_ALG` call incurs socket/syscall round-trip latency, so for small userspace buffers (`<= 1 KiB`) software NEON is faster; hardware offload pulls ahead past ~2.5 KiB and reaches **3–4×** speedup (and **5.5 Gbps** across 4 threads) at `16 KiB`. In-kernel crypto (`IPsec`, `dm-crypt`, `ksmbd`) has no syscall boundary and already beats CPU by **11–14×** at MTU/page sizes.

---

## 4. Key Linux 6.18 & Driver Fixes Included

1. **`crypto_completion_t` ABI (Linux 6.7+):** Replaced 6 raw `req->base.complete(&req->base, ...)` calls with `crypto_request_complete()` across `skcipher`, `aead`, `hash`, and `crc` (fixed hard spinlock hang on first completion).
2. **MSI-X entry ordering (Linux 6.2+):** Sorted `msix_entries` ascending `[2, 3, 4, 5, 6]` so `xarray` vector assignment matches `group-d` + `comp-0..3`.
3. **HMAC pad buffer stride (Linux 6.18):** Sized `ctx->hmac_pads` with `max3(statesize, descsize, blocksize)` because Linux 6.18 `shash` export writes `statesize = descsize + 1` bytes, previously clobbering `opad[0]` on all 5 HMAC algorithms.
4. **MD5 & SHA-384 fixes:** Fixed `md5` `sw_hash_interm_size` (`16 B` hash state instead of `88 B` `struct md5_state` `FORTIFY_SOURCE` overflow) and `authenc(hmac(sha384),cbc(aes))` `.sw_hash_name` typo (`"sha256"` → `"sha384"`).
5. **CRC32C & hygiene:** Added `CRYPTO_ALG_NO_FALLBACK` on `crc32c-al` (Linux 6.18 `crc32c-lib` has no `export_core`), preserved `AL_SSM_BARRIER`, removed duplicate `sha256-al` registration, removed double `pci_disable_device()` on unload, guarded zero-nents `dma_map_sg()` on multi-update `ahash`, and added `152-fix-sg_split.patch` for `!CONFIG_NEED_SG_DMA_LENGTH`.
