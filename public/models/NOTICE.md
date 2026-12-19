# Third-party models

## isnet-general-use-int8.onnx

Background removal (subject segmentation).

- Model: IS-Net "general use" from [DIS — Highly Accurate Dichotomous Image Segmentation](https://github.com/xuebinqin/DIS)
  by Xuebin Qin et al., licensed under the Apache License 2.0.
- Source file: `isnet-general-use.onnx` from the [rembg](https://github.com/danielgatis/rembg) model releases
  (SHA-256 of the original not tracked here).
- **Modified by Lightframes:** weights dynamically quantized to 8-bit integers with ONNX Runtime
  (`quantize_dynamic`, `QUInt8`, per channel) to shrink it from 179 MB to 45 MB for in-browser use.
- SHA-256 of this file: `1143d3d61145ed4cf5c6651bc1388af49bdd9d0f4db3b7d7dbe07170efeaecac`

Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0

## realesr-general-x4v3.onnx

AI upscaling (super-resolution, ×4).

- Model: Real-ESRGAN "general x4v3" from [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN),
  Copyright (c) 2021, Xintao Wang. BSD 3-Clause License.
- ONNX export by [Qualcomm AI Hub](https://huggingface.co/qualcomm/Real-ESRGAN-General-x4v3) (BSD-3-Clause),
  release v0.64.0, float precision.
- **Modified by Lightframes:** the external weights file merged into the .onnx (no change to the weights).
- SHA-256 of this file: `c6f13f8866203bc2aae3977eae6bce546b861e9e14e39682c03b17c9d6698c48`

Full license text: [LICENSE-realesrgan.txt](LICENSE-realesrgan.txt)

## depth-anything-v2-small-q4f16.onnx

3D photo effect (monocular depth), primary model.

- Model: Depth Anything V2 Small by Lihe Yang, Bingyi Kang, Zilong Huang, Zhen Zhao, Xiaogang Xu, Jiashi Feng and Hengshuang Zhao.
  Apache License 2.0. Only the Small variant is Apache-2.0. Base and Large are not used.
- Original weights: https://huggingface.co/depth-anything/Depth-Anything-V2-Small
- ONNX export (q4f16, unmodified): https://huggingface.co/onnx-community/depth-anything-v2-small
- Shipped with [img-auto-parallax](https://github.com/antfu/img-auto-parallax) and copied here so the browser loads it from this origin.
- SHA-256 of this file: `eca72971aea64216d767c70c534160de53b5435b588d362bac6dbd5a73f9bf1e`

Full license text: [LICENSE-depth-anything.txt](LICENSE-depth-anything.txt)

## fastdepth-320x256.onnx

3D photo effect fallback when the GPU has no WebGPU `shader-f16` feature.

- Model: FastDepth by Diana Wofk, Fangchang Ma, Tien-Ju Yang, Sertac Karaman and Vivienne Sze. MIT License.
- Source: https://github.com/dwofk/fast-depth
- ONNX export (320×256), as used by img-auto-parallax. Unmodified. Served from this origin.
- SHA-256 of this file: `dfc532a08f0ee34283d890d845e3824973f17240ad1d7eb617d9959ec8dc23c9`

Full license text: [LICENSE-fastdepth.txt](LICENSE-fastdepth.txt)

## img-auto-parallax (code)

The 3D preview and the depth runtime are [img-auto-parallax](https://github.com/antfu/img-auto-parallax) by Anthony Fu, MIT License.
Copyright (c) 2025-PRESENT Anthony Fu. The effect runs in the browser on vgpu / WebGPU. The package is not copied into this folder.
Full license text: [LICENSE-img-auto-parallax.txt](LICENSE-img-auto-parallax.txt)

## MI-GAN (downloaded at runtime, not stored here)

Object removal (inpainting), [MI-GAN](https://github.com/Picsart-AI-Research/MI-GAN) by Picsart AI Research,
MIT License (code and weights). Fetched from Hugging Face at a pinned revision and checked against its SHA-256.

## SCUNet (downloaded at runtime, not stored here)

AI noise reduction, [SCUNet](https://github.com/cszn/SCUNet) "color real PSNR" by Kai Zhang, Yawei Li, Jingyun Liang,
Jiezhang Cao, Yulun Zhang, Hao Tang, Deng-Ping Fan, Radu Timofte and Luc Van Gool. Apache License 2.0.
ONNX export from [Heliosoph/scunet-onnx](https://huggingface.co/Heliosoph/scunet-onnx), fetched from Hugging Face at a
pinned revision and checked against its SHA-256 (graph and external weights).
