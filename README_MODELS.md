# Panduan Penempatan Model Biometrik ONNX — TAGANA Kota Bandung

Sistem absensi wajah client-side di **TAGANA Kota Bandung** menggunakan arsitektur dual-engine:

1. **Primary Engine (`onnxruntime-web`)**:
   - **ArcFace `w600k_r50`** (ekstraksi embedding wajah 512-dimensi + *Cosine Similarity*, ambang batas default `>= 0.55`).
   - **MiniFASNetV2** (*passive anti-spoofing* untuk mendeteksi foto cetak / layar ponsel, ambang batas default `>= 0.50`).
2. **Automatic Fallback Engine (`@vladmandic/human`)**:
   - Mengambil alih secara otomatis apabila file bobot `.onnx` belum tersedia di `/public/models/` atau peramban/perangkat pengguna tidak mendukung WebGL/WASM ONNX secara penuh.
   - Status engine aktif selalu ditampilkan pada badge antarmuka (`ONNX ArcFace + MiniFASNetV2` atau `Fallback: Human`).

## Lokasi Penempatan File Model

Letakkan kedua file model berikut di dalam folder `public/models/`:

```text
public/
└── models/
    ├── w600k_r50.onnx        # ArcFace ResNet-50 (~167 MB, input 1x3x112x112 -> output 512-d embedding)
    └── minifasnet_v2.onnx    # MiniFASNetV2 anti-spoofing (~1.7 MB, input 1x3x80x80 -> output 2 kelas logits)
```

Sumber unduhan resmi:
- `https://huggingface.co/aabahagia/Absensi/resolve/main/w600k_r50.onnx`
- `https://huggingface.co/aabahagia/Absensi/resolve/main/minifasnet_v2.onnx`

> Catatan: File biner `public/models/*.onnx` diabaikan di `.gitignore` agar ukuran repositori tetap ringan. Aplikasi tetap berjalan langsung (*out-of-the-box*) tanpa crash menggunakan mode fallback `@vladmandic/human`.

## Variabel Lingkungan Opsional (`.env`)

```env
NEXT_PUBLIC_BIOMETRIC_SIMILARITY_THRESHOLD="0.55"
NEXT_PUBLIC_BIOMETRIC_ANTISPOOF_THRESHOLD="0.50"
```

## Privasi Biometrik

- Seluruh pemrosesan citra kamera dan inferensi model dilakukan **100% di sisi browser (client-side)**.
- Tidak ada video atau foto mentah wajah yang dikirim/disimpan ke server untuk proses pencocokan biometrik.
- Basis data (`face_profiles`) hanya menyimpan vektor numerik hasil ekstraksi (*embedding vector*) yang dapat di-reset kapan saja oleh **Admin Bendahara** atau **Admin Utama**.
