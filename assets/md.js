/* tiny Markdown renderer used by post.html */
function esc(t){return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function inl(s){return s.replace(/`([^`]+)`/g,'<code>$1</code>').replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,'<img src="$2" alt="$1" loading="lazy">').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g,'$1<i>$2</i>')}
function md(t){var c=[];t=t.replace(/```\w*\n([\s\S]*?)```/g,function(_,x){c.push(x);return '\n\n@@'+(c.length-1)+'@@\n\n'});
return esc(t).split(/\n{2,}/).map(function(b){b=b.trim();if(!b)return '';var m,L=b.split('\n');
if(m=b.match(/^@@(\d+)@@$/))return '<pre><code>'+esc(c[m[1]].replace(/\n$/,''))+'</code></pre>';
if(m=b.match(/^(#{1,4})\s+(.*)$/)){var n=m[1].length+1;return '<h'+n+'>'+inl(m[2])+'</h'+n+'>'}
if(/^-{3,}$/.test(b))return '<hr>';
if(L.length>1&&/^\|/.test(L[0])&&/^\|[\s:|-]+\|?$/.test(L[1])){var row=function(l,t){return '<tr>'+l.replace(/^\||\|$/g,'').split('|').map(function(x){return '<'+t+'>'+inl(x.trim())+'</'+t+'>'}).join('')+'</tr>'};return '<div class="tbl"><table><thead>'+row(L[0],'th')+'</thead><tbody>'+L.slice(2).map(function(l){return row(l,'td')}).join('')+'</tbody></table></div>'}
if(/^&gt;/.test(b))return '<blockquote>'+inl(b.replace(/^&gt;\s?/gm,'').replace(/\n/g,' '))+'</blockquote>';
var out='',buf=[],items=[],ord=0,st=1;
function fp(){if(buf.length)out+='<p>'+inl(buf.join('\n')).replace(/\n/g,'<br>')+'</p>';buf=[]}
function fl(){if(items.length)out+=(ord?'<ol'+(st>1?' start="'+st+'"':'')+'>':'<ul>')+items.map(function(i){return '<li>'+inl(i)+'</li>'}).join('')+(ord?'</ol>':'</ul>');items=[]}
L.forEach(function(l){var k=l.match(/^(?:([-*])|(\d+)\.)\s+(.*)$/);if(k){fp();if(!items.length){ord=k[2]?1:0;st=k[2]?+k[2]:1}items.push(k[3])}else{fl();buf.push(l)}});fp();fl();return out}).join('')}
