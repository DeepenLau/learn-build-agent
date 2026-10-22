import { getLesson } from '../course/catalog';
import { ModelError } from './config';
import { requestByteLimit, validateEnvelope } from './validation';
import { handleProviderRequest, modelErrorResponse } from './gateway';
import { projectModelBudget } from './project';

async function readBody(request: Request) {
  if(!request.headers.get('content-type')?.startsWith('application/json'))throw new ModelError('invalid_request');
  if(Number(request.headers.get('content-length'))>requestByteLimit)throw new ModelError('invalid_request');
  const reader=request.body?.getReader();if(!reader)throw new ModelError('invalid_request');
  const chunks: Uint8Array[]=[];let length=0;
  try { for(;;){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>requestByteLimit){await reader.cancel();throw new ModelError('invalid_request');}chunks.push(value);} }
  finally {reader.releaseLock();}
  const combined=new Uint8Array(length);let offset=0;for(const chunk of chunks){combined.set(chunk,offset);offset+=chunk.length;}
  try{return JSON.parse(new TextDecoder().decode(combined));}catch{throw new ModelError('invalid_request');}
}
export async function handleModelRequest(request: Request, transport: typeof fetch = fetch): Promise<Response> {
  try {
    const { target, config, request: raw } = validateEnvelope(await readBody(request));
    const lesson = target.lessonId ? getLesson(target.lessonId) : undefined;
    const budget = target.projectId === 'business-assistant' ? projectModelBudget : lesson?.exercise?.simulation ? lesson.exercise.budget : undefined;
    if (!budget) throw new ModelError('unsupported');
    return handleProviderRequest(raw, config, budget, request.signal, transport);
  } catch (error) { return modelErrorResponse(error, request.signal); }
}
