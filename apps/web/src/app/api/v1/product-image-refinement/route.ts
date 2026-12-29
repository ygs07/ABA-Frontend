import { randomUUID } from 'node:crypto';
import { proxyApiRequest } from '@/lib/server/apiProxy';

const maxImageBytes = 4 * 1024 * 1024;
const imageTypes = ['image/jpeg', 'image/png'];

export async function POST(request: Request) {
  const session = await proxyApiRequest(
    new Request(request.url, { headers: request.headers }),
    ['auth', 'me'],
  );
  if (!session.ok) return new Response(null, { status: session.status });

  const payload = await session.json();
  const user = payload.data ?? payload;
  const roles: string[] = (user.roles ?? []).map((role: { name: string }) => role.name);
  if (
    roles.some((role) => ['Analytics', 'Read Only Administrator'].includes(role)) ||
    !['Admin', 'Super Admin', 'Merchant'].includes(user.user_type?.name)
  ) return new Response(null, { status: 403 });

  const key = process.env.CLAID_AI_GENERAL_KEY;
  if (!key) return new Response(null, { status: 503 });

  const type = request.headers.get('content-type') ?? '';
  if (!imageTypes.includes(type)) return new Response(null, { status: 415 });
  if (Number(request.headers.get('content-length')) > maxImageBytes) {
    return new Response(null, { status: 413 });
  }
  const image = await request.blob();
  if (!image.size || image.size > maxImageBytes) return new Response(null, { status: 413 });

  const boundary = randomUUID();
  const options = JSON.stringify({ operations: { restorations: { decompress: 'auto' } } });
  const body = new Blob([
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="product"\r\nContent-Type: ${type}\r\n\r\n`,
    image,
    `\r\n--${boundary}\r\nContent-Disposition: form-data; name="data"\r\nContent-Type: application/json\r\n\r\n${options}\r\n--${boundary}--\r\n`,
  ]);

  try {
    const signal = AbortSignal.timeout(25_000);
    const edited = await fetch('https://api.claid.ai/v1/image/edit/upload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      body,
      signal,
    });
    if (!edited.ok) return new Response(null, { status: 502 });
    const result = await edited.json();
    const outputUrl = new URL(result.data.output.tmp_url);
    if (outputUrl.protocol !== 'https:') return new Response(null, { status: 502 });
    const output = await fetch(outputUrl, { signal, redirect: 'error' });
    const outputType = output.headers.get('content-type') ?? '';
    if (!output.ok || !imageTypes.includes(outputType)) return new Response(null, { status: 502 });
    const refined = await output.blob();
    if (!refined.size || refined.size > image.size) return new Response(null, { status: 422 });
    return new Response(refined, { headers: { 'Content-Type': outputType, 'Cache-Control': 'no-store' } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
