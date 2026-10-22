import {ModelError} from '../models/config';
import type {ModelRequest,ProjectScenario} from './types';
export const retryScenarios=['retry-network','retry-final-network','retry-report-network','retry-permission','retry-wait','retry-wait-equal','retry-wait-long','retry-wait-unknown'] as const;
export function simulateRetryFailure(request:ModelRequest,scenario:ProjectScenario){
 if(!retryScenarios.includes(scenario as typeof retryScenarios[number]))return false;
 const text=JSON.stringify(request.input),final=Array.isArray(request.input)&&request.input.some(item=>item&&typeof item==='object'&&'type'in item&&item.type==='function_call_output');
 if(scenario==='retry-final-network'&&!final||scenario==='retry-report-network'&&!text.includes('compose-report'))return true;
 if(scenario==='retry-permission')throw new ModelError('permission');
 if(scenario==='retry-wait')throw new ModelError('rate_limit',{retryAfterMs:1150});
 if(scenario==='retry-wait-equal')throw new ModelError('rate_limit',{retryAfterMs:5000,remainingMs:5000});
 if(scenario==='retry-wait-long')throw new ModelError('rate_limit',{retryAfterMs:6000,remainingMs:5000});
 if(scenario==='retry-wait-unknown')throw new ModelError('rate_limit');
 throw new ModelError('network');
}
