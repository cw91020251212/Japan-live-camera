export function clearTransientStartupParams(startupUrl:URL):URL{
  const transientByPath:Record<string,string[]>={
    // A linked heritage site and component are explicit destinations, not filters.
    '/heritage/':startupUrl.searchParams.has('site')?['county','kind','order']:['pref','county','place','kind','order'],
    '/mountains/':['mount','area','q','sort'],
    // An explicit Onsen area is a supported deep link; only transient filters reset.
    '/onsen/':['pref','q','tab'],
    '/prefecture-map/':[]
  };
  const transientKeys=Object.entries(transientByPath).find(([prefix])=>startupUrl.pathname.includes(prefix))?.[1]??[];
  transientKeys.forEach(key=>startupUrl.searchParams.delete(key));
  return startupUrl;
}
