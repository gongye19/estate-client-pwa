const realFetch=globalThis.fetch;
globalThis.fetch=(input,init)=>{
  const value=typeof input==='string'?input:input instanceof URL?input.href:input.url;
  if(value.startsWith('https://supabase.fixture.invalid/')){
    const url='http://127.0.0.1:'+process.env.TEST_SUPABASE_PORT+new URL(value).pathname+new URL(value).search;
    return realFetch(input instanceof Request?new Request(url,input):url,init);
  }
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(value)) throw new Error("Auth verification blocks external network requests");
  return realFetch(input,init);
};
