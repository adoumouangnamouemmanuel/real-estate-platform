export type ProfileImageKind = "avatar" | "logo";
export async function prepareProfileImage(
  file: File,
  kind: ProfileImageKind,
  zoom: number,
  x: number,
  y: number,
): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error("Couldn't prepare this image. Please try another photo.");
    });
    if (image.naturalWidth * image.naturalHeight > 25000000)
      throw new Error("Choose an image smaller than 25 megapixels.");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error("Couldn't prepare this image. Please try another photo.");
    const scale =
      kind === "logo"
        ? Math.min(480 / image.naturalWidth, 480 / image.naturalHeight)
        : Math.max(512 / image.naturalWidth, 512 / image.naturalHeight) * zoom;
    const width = image.naturalWidth * scale,
      height = image.naturalHeight * scale;
    const left =
      kind === "logo" ? (512 - width) / 2 : (-(width - 512) * x) / 100;
    const top =
      kind === "logo" ? (512 - height) / 2 : (-(height - 512) * y) / 100;
    context.drawImage(image, left, top, width, height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) =>
          value
            ? resolve(value)
            : reject(
                new Error(
                  "Couldn't prepare this image. Please try another photo.",
                ),
              ),
        "image/webp",
        0.9,
      ),
    );
    return new File(
      [blob],
      `profile.${blob.type === "image/webp" ? "webp" : "png"}`,
      { type: blob.type },
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
