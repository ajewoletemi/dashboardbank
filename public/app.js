const $=s=>document.querySelector(s);
const authView=$("#authView"), dashboardView=$("#dashboardView");
function setTab(tab){
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
  $("#loginForm").classList.toggle("hidden",tab!=="login");
  $("#registerForm").classList.toggle("hidden",tab!=="register");
}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>setTab(b.dataset.tab)));
async function api(url,options={}){
  const response=await fetch(url,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})},credentials:"same-origin"});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error||"Something went wrong.");
  return data;
}
function showDashboard(user){
  authView.classList.add("hidden");dashboardView.classList.remove("hidden");
  $("#hello").textContent=`Welcome, ${user.fullName||"Customer"}`;
  if(user.role==="admin"){ $("#adminPanel").classList.remove("hidden"); loadAdmin(); }
  else $("#adminPanel").classList.add("hidden");
}
function showAuth(){dashboardView.classList.add("hidden");authView.classList.remove("hidden");}
$("#loginForm").addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget;const button=form.querySelector("button");const msg=$("#loginMsg");
  button.disabled=true;msg.textContent="";
  try{const data=await api("/api/auth/login",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(form)))});showDashboard(data.user);}
  catch(err){msg.textContent=err.message;}finally{button.disabled=false;}
});
$("#registerForm").addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget;const button=form.querySelector("button");const msg=$("#registerMsg");
  button.disabled=true;msg.textContent="";
  try{const data=await api("/api/auth/register",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(form)))});showDashboard(data.user);}
  catch(err){msg.textContent=err.message;}finally{button.disabled=false;}
});
$("#logoutBtn").addEventListener("click",async()=>{try{await api("/api/auth/logout",{method:"POST"});}finally{showAuth();}});
async function loadAdmin(){
  const host=$("#adminContent");
  try{
    const data=await api("/api/admin/overview");
    const rows=data.users.map(u=>`<tr><td>${escapeHtml(u.full_name)}</td><td>${escapeHtml(u.email)}</td><td>${escapeHtml(u.role)}</td><td>${escapeHtml(u.status)}</td><td>${new Date(u.created_at).toLocaleDateString()}</td><td>${u.role==="customer"&&u.status==="active"?`<button class="suspend" data-suspend="${u.id}">Suspend</button>`:"—"}</td></tr>`).join("");
    host.innerHTML=`<table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Created</th><th>Action</th></tr></thead><tbody>${rows||"<tr><td colspan='6'>No profiles yet.</td></tr>"}</tbody></table><p class="bottom-note">Audit events recorded: ${data.events.length}. Password hashes are never displayed.</p>`;
    host.querySelectorAll("[data-suspend]").forEach(btn=>btn.addEventListener("click",async()=>{
      if(!confirm("Suspend this demo customer profile?"))return;
      try{await api(`/api/admin/users/${btn.dataset.suspend}/suspend`,{method:"POST",body:"{}"});loadAdmin();}
      catch(err){alert(err.message);}
    }));
  }catch(err){host.textContent=err.message;}
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("#year").textContent=new Date().getFullYear();
api("/api/me").then(data=>showDashboard(data.user)).catch(()=>showAuth());
