export function clearTransientStartupParams(startupUrl:URL):URL{
  const transientByPath:Record<string,string[]>={
    '/map/':['camera','q'],
    '/heritage/':['site','pref','county','place','kind','order'],
    '/mountains/':['mount','area','q','sort'],
    // An explicit Onsen area is a supported deep link; only transient filters reset.
    '/onsen/':['pref','q','tab'],
    '/prefecture-map/':[]
  };
  const transientKeys=Object.entries(transientByPath).find(([prefix])=>startupUrl.pathname.includes(prefix))?.[1]??[];
  transientKeys.forEach(key=>startupUrl.searchParams.delete(key));
  return startupUrl;
}
