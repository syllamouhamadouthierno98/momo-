const {WA,PAY,tcls,esc,fm,img,cards,slugify}=MomoViews,$=s=>document.querySelector(s);
// Anciennes adresses en « # » (liens déjà partagés sur WhatsApp ou Snapchat).
const legacy={boutique:"/boutique","boutique-s":"/collections/sneakers","boutique-m":"/collections/sandales-et-mules",collections:"/collections",apropos:"/a-propos",contact:"/contact",commande:"/commande"};
const old=()=>{const h=location.hash.slice(1),id=/^produit-(\d+)$/.exec(h);if(location.pathname==="/"&&(id||Object.hasOwn(legacy,h)))location.replace(id?"/produit/"+id[1]:legacy[h])};
old();addEventListener("hashchange",old);
let P=[];
let cart=[];try{cart=JSON.parse(localStorage.getItem("ms-cart")||"[]")}catch(e){}
const save=()=>{try{localStorage.setItem("ms-cart",JSON.stringify(cart))}catch(e){}};
const toast=t=>{const e=$("#toast");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),2200)};
const find=id=>P.find(x=>x.id==id);
const cartProduct=line=>find(line.id)||{n:line.n||"Produit supprimé",b:line.b||"",p:Number(line.p)||0,img:line.img||""};
const total=()=>cart.reduce((a,l)=>a+cartProduct(l).p*l.q,0);
function add(id,size,q=1){const p=find(id),l=cart.find(x=>x.id==id&&x.size==size);if(!p)return;if(l)l.q+=q;else cart.push({id,size,q,n:p.n,b:p.b,p:p.p,img:p.img});save();drawCart();toast("Ajouté au panier")}
function drawCart(){
 $("#cn").textContent=cart.reduce((a,l)=>a+l.q,0);
 $("#dl").innerHTML=cart.length?cart.map((l,i)=>{const p=cartProduct(l);return`<div class="it"><img src="${esc(img(p,400))}" alt="" width="76" height="76"><div><b>${esc(p.n)}</b><br><small>Pointure ${esc(l.size)} · ${fm(p.p)}</small><div class="q" style="margin-top:6px"><button data-q="${i},-1" aria-label="Moins">−</button><span>${l.q}</span><button data-q="${i},1" aria-label="Plus">+</button></div></div><button class="x" data-r="${i}">Retirer</button></div>`}).join(""):'<p class="empty">Votre panier est vide.</p>';
 $("#df").innerHTML=cart.length?`<div class="cart-t"><span>Sous-total</span><span>${fm(total())}</span></div><p style="font-size:13px;color:var(--mut);margin:0 0 12px">Frais de livraison confirmés avec vous sur WhatsApp.</p><a class="btn r" style="width:100%" href="/commande" id="go">Passer à la commande</a>`:"";
}
const dr=o=>{$("#dr").classList.toggle("o",o);document.body.style.overflow=o?"hidden":""};
$("#cb").onclick=()=>dr(true);$("#dc").onclick=$("#ds").onclick=()=>dr(false);
$("#dl").onclick=e=>{const q=e.target.dataset.q,r=e.target.dataset.r;if(q){const[i,d]=q.split(",").map(Number);cart[i].q=Math.max(1,cart[i].q+d)}if(r!==undefined)cart.splice(+r,1);if(q||r!==undefined){save();drawCart()}};
$("#df").onclick=e=>{if(e.target.id=="go")dr(false)};
$("#bg").onclick=()=>$("#nv").classList.toggle("o");
const checkout=()=>{if(!cart.length)return`<div class="w empty"><h1>Votre panier est vide</h1><p><a class="btn" href="/boutique">Voir la boutique</a></p></div>`;return`<section class="s"><div class="w"><div class="sh"><h1>Commande</h1></div><div class="tw"><form class="f" id="fo"><label>Nom complet<input name="n" required autocomplete="name"></label><label>Numéro de téléphone<input name="t" type="tel" required autocomplete="tel"></label><label>Ville ou quartier<input name="v" required></label><label>Adresse de livraison<input name="a" required></label><label>Point de livraison (repère)<input name="r"></label><label>Mode de livraison<select name="m"><option>Dakar (moins de 24h)</option><option>Hors Dakar (2 à 6 jours)</option><option>Hors du pays (2 à 6 jours)</option><option>Retrait à la boutique (Colobane)</option></select></label><div><b style="font-size:14px">Mode de paiement souhaité</b><div class="rd" style="margin-top:8px">${Object.keys(PAY).map((k,i)=>`<label><input type="radio" name="p" value="${k}" ${i?"":"checked"}><span class="pt ${tcls[k]}"><img src="${PAY[k]}" alt=""></span>${k}</label>`).join("")}</div></div><button class="btn r" type="submit">Envoyer ma commande par WhatsApp</button><p style="font-size:13px;color:var(--mut);margin:0">Aucun paiement n’est pris sur le site. La commande est confirmée avec vous sur WhatsApp, puis le paiement se fait avec le moyen choisi.</p></form><div class="info" style="margin:0;align-self:start"><h3 style="font-size:18px">Récapitulatif</h3>${cart.map(l=>{const p=cartProduct(l);return`<span>${l.q} × ${esc(p.n)} (pointure ${esc(l.size)})<br><b>${fm(p.p*l.q)}</b></span>`}).join("")}<div class="cart-t"><span>Sous-total</span><span>${fm(total())}</span></div><span style="color:var(--mut)">Frais de livraison confirmés sur WhatsApp.</span></div></div></div></section>`};
function fil(){const g=k=>$("#"+k).value,q=g("q").toLowerCase();let r=P.filter(p=>(!q||(p.n+p.b).toLowerCase().includes(q))&&(!g("fc")||slugify(p.cat)==slugify(g("fc")))&&(!g("fb")||p.b==g("fb"))&&(!g("fk")||p.c==g("fk"))&&(!g("fs")||p.s.includes(+g("fs"))));if(g("ft")=="a")r.sort((a,b)=>a.p-b.p);if(g("ft")=="d")r.sort((a,b)=>b.p-a.p);$("#gr").innerHTML=r.length?cards(r):'<p class="empty" style="grid-column:1/-1">Aucun modèle ne correspond.</p>';rv()}
function rv(){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{threshold:.1});document.querySelectorAll(".rv").forEach(e=>io.observe(e))}
function initProduct(id){let s=0,q=1;
  $("#sz").onclick=e=>{const b=e.target.closest("button");if(!b||b.disabled)return;s=+b.dataset.s;document.querySelectorAll("#sz button").forEach(x=>x.classList.toggle("on",x==b));$("#er").textContent=""};
  $("#qm").onclick=()=>$("#qv").textContent=q=Math.max(1,q-1);$("#qp").onclick=()=>$("#qv").textContent=q=Math.min(10,q+1);
  const go=n=>{if(!s){$("#er").textContent="Choisissez d’abord une pointure.";return false}add(id,s,q);if(n)location.href="/commande";else dr(true);return true};
  $("#ad").onclick=()=>go(false);$("#bn").onclick=()=>go(true);
  const z=$("#zm");z.onclick=e=>{const r=z.getBoundingClientRect();z.firstChild.style.transformOrigin=((e.clientX-r.left)/r.width*100)+"% "+((e.clientY-r.top)/r.height*100)+"%";z.classList.toggle("z")};
  z.onmousemove=e=>{if(z.classList.contains("z")){const r=z.getBoundingClientRect();z.firstChild.style.transformOrigin=((e.clientX-r.left)/r.width*100)+"% "+((e.clientY-r.top)/r.height*100)+"%"}}
}
function initCheckout(){$("#m").innerHTML=checkout();
 if(cart.length)$("#fo").onsubmit=e=>{e.preventDefault();const d=new FormData(e.target);const t=`Bonjour Momo Shoes, je souhaite commander :\n${cart.map(l=>{const p=cartProduct(l);return `- ${l.q} x ${p.n}, pointure ${l.size} (${fm(p.p*l.q)})`}).join("\n")}\nSous-total : ${fm(total())}\n\nNom : ${d.get("n")}\nTéléphone : ${d.get("t")}\nVille/quartier : ${d.get("v")}\nAdresse : ${d.get("a")}\nRepère : ${d.get("r")||"-"}\nLivraison : ${d.get("m")}\nPaiement souhaité : ${d.get("p")}`;const u="https://wa.me/"+WA+"?text="+encodeURIComponent(t);$("#m").innerHTML=`<div class="w empty"><h2 style="color:var(--ink)">Dernière étape</h2><p>Touchez le bouton pour envoyer votre commande sur WhatsApp. Nous la confirmons avec vous ensuite.</p><p><a class="btn r" href="${u}" target="_blank" rel="noopener">Ouvrir WhatsApp</a></p></div>`};
}
rv();drawCart();
if($("#fc2"))$("#fc2").onsubmit=e=>{e.preventDefault();const d=new FormData(e.target);$("#fc2").innerHTML=`<p>Touchez le bouton pour envoyer votre message.</p><a class="btn r" target="_blank" rel="noopener" href="https://wa.me/${WA}?text=${encodeURIComponent("Bonjour, c’est "+d.get("n")+". "+d.get("m"))}">Ouvrir WhatsApp</a>`};
fetch("/api/products").then(r=>{if(!r.ok)throw new Error("catalogue");return r.json()}).then(data=>{P=data.products||[];const oldCount=cart.length;cart=cart.filter(l=>find(l.id));save();drawCart();if(cart.length<oldCount)toast("Un article indisponible a été retiré du panier.");
 const pd=$("[data-product]");if(pd)initProduct(+pd.dataset.product);
 if($("#gr")){document.querySelectorAll(".flt input,.flt select").forEach(e=>e.oninput=fil);if([...document.querySelectorAll(".flt input,.flt select")].some(e=>e.value))fil()}
 if($("#checkout"))initCheckout()}).catch(e=>{console.error(e);toast("Catalogue momentanément indisponible. Réessayez dans un instant.");if($("#checkout"))$("#checkout p").textContent="Réessayez dans quelques instants ou contactez-nous sur WhatsApp."});
