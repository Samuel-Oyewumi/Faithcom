import { handle } from './handler.ts';

declare const Deno: { env: { get(name: string): string | undefined }; serve(run: (req: Request) => Promise<Response>): void };

Deno.serve((req) =>
  handle(req, {
    supabaseUrl: Deno.env.get('SUPABASE_URL')!,
    // Tolerates spaces or quotes copied in with the key
    fishKey: (Deno.env.get('FISH_API_KEY') ?? '').trim().replace(/^["']|["']$/g, '').trim(),
    // s3-pro-free costs nothing (fair use, for development). Set FISH_TTS_MODEL to change it.
    model: Deno.env.get('FISH_TTS_MODEL') || 's3-pro-free',
  }),
);
