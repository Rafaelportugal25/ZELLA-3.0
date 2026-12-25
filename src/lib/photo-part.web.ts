export async function photoPart(body: FormData, uri: string) {
  body.append('', await (await fetch(uri)).blob());
}
