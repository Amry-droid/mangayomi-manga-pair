const fs=require('fs'),assert=require('assert/strict');
let replies=[];
class Client{async get(url){let r=replies.shift();assert(r,url);return {body:JSON.stringify(r)}}}
const id='12345678-1234-1234-1234-123456789abc';
const node=(text='',attrs={},children={})=>({text,attr:k=>attrs[k],select:k=>children[k]||[],selectFirst:k=>(children[k]||[])[0]});
const sources=require('./repos/index.json');
assert.equal(new Set(sources.map(s=>s.id)).size,7);
assert.deepEqual(require('./index.json'),[sources[1],sources[3]]);
(async()=>{
for(const source of require('./repos/index.json')){
 const key=source.name.toLowerCase().replace(/ /g,'');
 assert.deepEqual(require('./repos/'+key+'.json'),[source]);
 const Ext=new Function('MProvider','Client',fs.readFileSync('extensions/'+key+'.js','utf8')+';return DefaultExtension')(class{},Client);
 const e=new Ext();e.source=source;
 assert(Array.isArray(e.getFilterList()));
 assert(source.sourceCodeUrl.endsWith('/extensions/'+key+'.js'));
 if(key==='mangadex'){
 const m={id,attributes:{title:{en:'Sample'},description:{},tags:[]},relationships:[]};
 const ch={id,attributes:{chapter:'1',publishAt:'2020-01-01T00:00:00Z'},relationships:[]};
 replies=[{data:[m],total:2},{data:m},{data:[ch],total:2},{data:[{...ch,id:id.replace('a','b')}],total:2},{baseUrl:'https://images.test',chapter:{hash:'hash',data:['1.png','2.png']}}];
 let result=await e.search('Sample',1);assert(result.hasNextPage);
 let detail=await e.getDetail(result.list[0].link);assert.equal(detail.chapters.length,2);assert.equal(detail.chapters[0].dateUpload,'1577836800000');
 assert.equal((await e.getPageList(detail.chapters[0].url))[1].url,'https://images.test/data/hash/2.png');
 }else if(key==='weebcentral'){
   let path;
   const img=node('',{'data-src':'https://images.test/1.png'});
   const card=node('',{},{'section > a':[node('Sample',{href:'/series/abc/sample'})],img:[img]});
   const chapter=node('Ch. 2',{href:'/chapters/def'},{time:[node('',{datetime:'2020-01-01T00:00:00Z'})]});
   e.request=async url=>{path=url;return node('',{},{article:[card],h1:[node('Sample')],"a[href*='/chapters/']":[chapter,chapter],'section > img':[img]})};
   const result=await e.search('A & B',1,[]);assert.match(path,/A%20%26%20B/);assert.equal(result.hasNextPage,false);
   const detail=await e.getDetail(result.list[0].link);assert.equal(path,'/series/abc/full-chapter-list');
   assert.equal(detail.chapters.length,1);assert.equal(detail.chapters[0].dateUpload,'1577836800000');
   assert.equal((await e.getPageList(detail.chapters[0].url))[0].url,'https://images.test/1.png');
 }else if(key==='atsumaru'){
   e.getPreference=()=>false;
   const item={title:'Sample',id:'abc',poster:'cover.jpg'};
   const chapter={id:'def',number:2,createdAt:1577836800};
   e.requestJson=async path=>path.includes('documents/search')?{hits:[{document:item}],page:1,found:1}:
     path.includes('allChapters')?{chapters:[chapter,chapter]}:path.includes('read/chapter')?{readChapter:{pages:[{image:'1.png'}]}}:{mangaPage:item};
   const result=await e.search('Sample',1,[]);assert.equal(result.hasNextPage,false);
   const detail=await e.getDetail(result.list[0].link);assert.equal(detail.chapters.length,1);
   assert.equal(detail.chapters[0].dateUpload,'1577836800000');
   assert.equal((await e.getPageList(detail.chapters[0].url))[0].url,'https://cdn.atsu.moe/static/1.png');
 }else if(key==='mangafire'){
   e.getPreference=()=>null;
   const item={title:'Sample',hid:'abc',poster:{small:'cover.jpg',medium:'cover.jpg'},genres:[],status:'finished'};
   const ch={number:2,id:'def',createdAt:'2020-01-01T00:00:00Z'};
   e.requestAPI=async path=>path.includes('keyword=')?{items:[item],meta:{hasNext:false}}:
     path.includes('language=')?{items:[ch,ch],meta:{hasNext:false}}:path.startsWith('/chapters/')?{data:{pages:[{url:'https://images.test/1.png'}]}}:{data:item};
   const result=await e.search('Sample',1,[]);const detail=await e.getDetail(result.list[0].link);
   assert.equal(detail.status,1);assert.equal(detail.chapters.length,1);assert.equal(detail.chapters[0].dateUpload,'1577836800000');
   assert.equal((await e.getPageList(detail.chapters[0].url))[0].url,'https://images.test/1.png');
 }else{
 const img=node('',{'data-src':'//images.test/1.png'}),title=node('Sample',{href:'/manga/2/sample'});
 const card=node('',{},{img:[img],"a[href*='/manga/']":[title],"h3 a[href*='/manga/']":[title]});
 e.document=async()=>node('',{},{'.grid > div':[card],'.list-comic-item-wrap':[card],'picture img':[img],'.container-chapter-reader img':[img],'#chapters a[href]':[node('Ch. 1',{href:'/chapters/1'})],h1:[title]});
 for(let result of [await e.search('Sample',1),await e.getPopular(1),await e.getLatestUpdates(1)])assert.equal(result.list[0].name,'Sample');
 if(key==='mangapill')assert.equal((await e.getDetail('/manga/2/sample')).chapters.length,1);
 assert.equal((await e.getPageList('/chapters/1'))[0].url,'https://images.test/1.png');
 }
 const filters=e.getFilterList();
 if(key==='mangadex'||key==='mangapill'){
   filters[0].state=filters[1].state=1;
   let request;
   e.api=async path=>{request=path;return path==='/manga/tag'?{data:[{attributes:{name:{en:'Mystery'}},id:'xyz'}]}:{data:[],total:0}};
   e.listing=async path=>{request=path};
   await e.search('',1,filters);
   assert.match(request,key==='mangadex'?/completed.*xyz/:/finished.*Mystery/);
 }
 if(key==='mangabat'||key==='mangakakalot'){
   filters[0].state=1;e.listing=async path=>path;
   assert.equal(await e.search('',1,filters),'/manga-list/completed-manga');
   const ch={url:'/chapter-3',name:'Chapter 3'};
   const merged=e.mergeChapters([ch,{url:'/chapter-1',name:'Chapter 1'}],[{...ch,dateUpload:'12345'}]);
   assert.equal(merged.length,2);assert.equal(merged[0].dateUpload,'12345');
 }
 if(key==='mangafire'){
   // Exercise the full request path with simulated HTTP responses.
   const app=new Ext();app.source=source;app.getPreference=()=>null;
   const calls=[];
   let response;
   app.client={get:async(url,headers)=>{
     calls.push(new URL(url));assert.equal(headers.Accept,'application/json');
     return response;
   }};
   const reply=data=>{response={statusCode:200,body:JSON.stringify(data)}};
   const title={id:'abc',title:'Sample',slug:'sample',poster:{large:'cover.jpg'}};
   reply({data:[title],meta:{has_more:true}});
   const found=await app.search('A & B',2);
   assert.equal(found.list[0].link,'abc');assert(found.hasNextPage);
   assert.equal(calls[0].pathname,'/api/v2/titles');
   assert.equal(calls[0].searchParams.get('keyword'),'A & B');
   assert.equal(calls[0].searchParams.get('languages[]'),'en');
   assert.equal(calls[0].searchParams.get('page'),'2');
   assert.equal((await app.getPopular(1)).list[0].imageUrl,'cover.jpg');
   assert.equal(calls[1].searchParams.get('order[views_30d]'),'desc');
   await app.getLatestUpdates(1);assert.equal(calls[2].searchParams.get('order[chapter_updated_at]'),'desc');
   reply({data:{pages:{items:[{url:'https://images.test/a.jpg'}]}}});
   assert.equal((await app.getPageList('/chapters/abc'))[0].url,'https://images.test/a.jpg');
   assert.equal(calls[3].pathname,'/api/v2/chapters/abc');
   reply({data:[]});assert.deepEqual(await app.search('nothing',1),{list:[],hasNextPage:false});
   reply({unexpected:true});await assert.rejects(app.getPopular(1),/unexpected list/);
   response={statusCode:403,body:'Forbidden'};await assert.rejects(app.getPopular(1),/403/);
   response={statusCode:200,body:'<html>verification</html>'};await assert.rejects(app.getPopular(1),/WebView/);
   const queue=[{data:title},{data:[{id:'b',number:2,created_at:1577836800}],meta:{last_page:2}},
     {data:[{id:'a',number:1}],meta:{last_page:2}}];
   app.client.get=async url=>{calls.push(new URL(url));return {statusCode:200,body:JSON.stringify(queue.shift())}};
   const detail=await app.getDetail('https://mangafire.to/title/abc-sample');
   assert.equal(detail.chapters.length,2);assert.equal(detail.chapters[0].dateUpload,'1577836800000');
   assert.equal(calls.at(-1).pathname,'/api/v2/titles/abc/chapters');
   assert.equal(calls.at(-1).searchParams.get('page'),'2');
 }
 if(key==='mangakakalot'){
   const app=new Ext();app.source=source;let attempts=0;
   assert(!('User-Agent' in app.getHeaders()));
   app.client.get=async()=>{attempts++;return {statusCode:403,body:'Forbidden'}};
   await assert.rejects(app.fetchApiChapters('/api/test','/manga/test',Date.now()),/WebView/);
   assert.equal(attempts,1);
   app.client.get=async()=>({statusCode:200,body:'<title>Just a moment...</title>'});
   await assert.rejects(app.request('/manga-list/hot-manga'),/verification/);
   app.client.get=async()=>({statusCode:200,body:'<article>Just a Moment</article>'});
   assert.match(await app.request('/'),/article/);
 }
 console.log(key,'passed');
}
})();
