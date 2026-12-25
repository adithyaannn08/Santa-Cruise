"""Create smaller web copies of the supplied GLB models (requires Pillow)."""
import io
import json
import struct
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "models"


def optimize(name, max_size):
    source = (ROOT / f"{name}.glb").read_bytes()
    json_size, _ = struct.unpack_from("<II", source, 12)
    document = json.loads(source[20:20 + json_size])
    bin_size, _ = struct.unpack_from("<II", source, 20 + json_size)
    binary = source[28 + json_size:28 + json_size + bin_size]
    image_views = {image["bufferView"]: image for image in document["images"]}
    result = bytearray()
    for index, view in enumerate(document["bufferViews"]):
        assert view.get("buffer", 0) == 0
        offset = view.get("byteOffset", 0)
        data = binary[offset:offset + view["byteLength"]]
        if index in image_views:
            image = Image.open(io.BytesIO(data))
            has_alpha = "transparency" in image.info or "A" in image.getbands()
            image = image.convert("RGBA" if has_alpha else "RGB")
            image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
            encoded = io.BytesIO()
            if has_alpha:
                image.save(encoded, format="PNG", optimize=True)
            else:
                image.save(encoded, format="JPEG", quality=94, subsampling=0, optimize=True)
            data = encoded.getvalue()
            image_views[index]["mimeType"] = "image/png" if has_alpha else "image/jpeg"
        result.extend(b"\0" * (-len(result) % 4))
        view["byteOffset"] = len(result)
        view["byteLength"] = len(data)
        result.extend(data)
    document["buffers"][0]["byteLength"] = len(result)
    result.extend(b"\0" * (-len(result) % 4))
    metadata = json.dumps(document, separators=(",", ":")).encode()
    metadata += b" " * (-len(metadata) % 4)
    size = 12 + 8 + len(metadata) + 8 + len(result)
    output = (struct.pack("<4sII", b"glTF", 2, size)
              + struct.pack("<II", len(metadata), 0x4E4F534A) + metadata
              + struct.pack("<II", len(result), 0x004E4942) + result)
    (ROOT / f"{name}-web.glb").write_bytes(output)
    print(f"{name}: {len(source):,} -> {len(output):,} bytes")


if __name__ == "__main__":
    optimize("house", 768)
    optimize("sleigh", 1024)
