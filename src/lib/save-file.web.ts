export function saveBlob(name: string, blob: Blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  // After the browser has taken it.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export async function saveTextFile(name: string, text: string, mimeType: string) {
  saveBlob(name, new Blob([text], { type: mimeType }));
}
