import type {ProjectSource} from '../src/lib/execution/types';
import {mcpProbeProject} from './mcp-fixtures';
const httpBase:ProjectSource=mcpProbeProject;
export const httpProbeProject:ProjectSource={...httpBase,files:{...httpBase.files,[httpBase.entry]:httpBase.files[httpBase.entry].replace("{method:'initialize'}","{method:'initialize',transport:'http'}").replace("const closed=await", "const terminated=await adapters.mcp({method:'terminate'}); const closed=await").replace('result,closed','result,terminated,closed')}};

