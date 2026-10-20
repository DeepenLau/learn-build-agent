import { handleModelRequest } from '@/lib/models/server';
export async function POST(request: Request) { return handleModelRequest(request); }
