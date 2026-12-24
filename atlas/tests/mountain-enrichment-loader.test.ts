import {describe, expect, it, vi} from 'vitest';
import {createMountainEnrichmentLoader} from '../src/mountain-enrichment-loader';

const record={description:'山岳資料',routes:[],huts:[],highlights:[],visitorStats:null,sources:[],photos:[]};
const ok=()=>({ok:true,status:200,json:async()=>record});

describe('per-mountain enrichment loading',()=>{
  it('requests one allowlisted mountain file and reuses its in-flight and successful cache',async()=>{
    let resolveRequest!:(value:ReturnType<typeof ok>)=>void;
    const fetcher=vi.fn(()=>new Promise<ReturnType<typeof ok>>(resolve=>{resolveRequest=resolve;}));
    const load=createMountainEnrichmentLoader(['m001'],'/Japan-live-camera/atlas/',fetcher);
    const first=load('m001');
    const second=load('m001');
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith('/Japan-live-camera/atlas/mountain-enrichment/m001.json');
    resolveRequest(ok());
    await expect(first).resolves.toEqual(record);
    await expect(second).resolves.toEqual(record);
    await expect(load('m001')).resolves.toEqual(record);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('rejects IDs outside the fixed allowlist without making a request',async()=>{
    const fetcher=vi.fn();
    const load=createMountainEnrichmentLoader(['m001'],'/atlas/',fetcher);
    await expect(load('../m002')).rejects.toThrow(/allowlist/i);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('does not permanently cache a failed response and allows the same mountain to retry',async()=>{
    const fetcher=vi.fn().mockResolvedValueOnce({ok:false,status:503,json:async()=>null}).mockResolvedValueOnce(ok());
    const load=createMountainEnrichmentLoader(['m001'],'/atlas/',fetcher);
    await expect(load('m001')).rejects.toThrow('HTTP 503');
    await expect(load('m001')).resolves.toEqual(record);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('rejects malformed response data instead of rendering it as research content',async()=>{
    const fetcher=vi.fn().mockResolvedValue({ok:true,status:200,json:async()=>({description:'bad'})});
    const load=createMountainEnrichmentLoader(['m001'],'/atlas/',fetcher);
    await expect(load('m001')).rejects.toThrow(/invalid mountain enrichment/i);
  });
});
