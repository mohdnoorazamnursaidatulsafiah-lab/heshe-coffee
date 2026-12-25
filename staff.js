(function(){
 const app=document.getElementById("staffApp"),toast=document.getElementById("staffToast");
 const SESSION="heshe_staff_session_v1";
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>"RM "+Number(v||0).toFixed(2);
 const roles=["Kitchen Staff","Cashier / Barista","Manager"];
 const sb=()=>window.sb;
 function notify(msg){toast.textContent=msg;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),2600)}
 async function hash(v){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
 function session(){try{return JSON.parse(localStorage.getItem(SESSION))}catch(e){return null}}
 function logout(){localStorage.removeItem(SESSION);login()}
 function login(){
  app.innerHTML=`<div class="staff-login"><div class="auth-card"><div class="auth-logo">He&amp;She Coffee</div><h1>Staff Login</h1><p class="auth-subtitle">Login to the staff portal.</p><div id="staffAlert"></div><form id="staffLoginForm"><div class="form-group"><label>Staff Role</label><select name="role" required><option value="">Select your role</option><option>Kitchen Staff</option><option>Cashier / Barista</option><option>Manager</option></select></div><div class="form-group"><label>Email Address</label><input type="email" name="email" required placeholder="Enter staff email"></div><div class="form-group"><label>Password</label><input type="password" name="password" required placeholder="Enter password"></div><button class="checkout-button full-width" type="submit">Login</button></form><div class="auth-links"><a href="index.html#login">Back to Customer Login</a></div></div></div>`;
  document.getElementById("staffLoginForm").addEventListener("submit",async e=>{
   e.preventDefault();const fd=new FormData(e.target),role=fd.get("role"),email=fd.get("email").trim();
   const alertBox=document.getElementById("staffAlert");
   const {data:user,error}=await sb().from("users").select("id,name,email,role,password").ilike("email",email).maybeSingle();
   if(error){alertBox.innerHTML='<div class="alert alert-error">Database access error: '+esc(error.message)+'. Check Supabase users table SELECT permission / RLS policy.</div>';return}
   if(!user){alertBox.innerHTML='<div class="alert alert-error">Email not found in public.users. Check the email spelling.</div>';return}
   if(user.role!==role){alertBox.innerHTML='<div class="alert alert-error">This account role is '+esc(user.role)+', but you selected '+esc(role)+'. Please choose the matching role.</div>';return}
   const pass=fd.get("password"),hashed=await hash(pass);
   if(user.password!==pass&&user.password!==hashed){alertBox.innerHTML='<div class="alert alert-error">Email and role match, but password does not match the stored password. Check how the password was saved.</div>';return}
   if(role==="Manager"){
    localStorage.setItem("heshe_manager_session_v1",JSON.stringify({id:user.id}));
    window.location.href="index.html#manager-dashboard";
    return;
   }
   localStorage.setItem(SESSION,JSON.stringify({id:user.id,role:user.role}));dashboard(user);
  });
 }
 async function loadOrders(){
  const {data:orders,error}=await sb().from("orders").select("*").order("created_at",{ascending:false});
  if(error)throw error;
  const ids=(orders||[]).map(o=>o.id);
  let items=[],payments=[];
  if(ids.length){
   const [ir,pr]=await Promise.all([sb().from("order_items").select("*").in("order_id",ids),sb().from("payments").select("*").in("order_id",ids)]);
   if(ir.error)throw ir.error;if(pr.error)throw pr.error;items=ir.data||[];payments=pr.data||[];
  }
  return (orders||[]).map(o=>({...o,items:items.filter(i=>Number(i.order_id)===Number(o.id)),payment:payments.find(p=>Number(p.order_id)===Number(o.id))||null}));
 }
 function orderCard(o,role){
  const items=o.items.map(i=>`<li>${esc(i.product_name)} × ${Number(i.quantity)} — ${money(i.line_total)}</li>`).join("");
  const pay=o.payment?.payment_status||"Pending";
  let actions="";
  if(role==="Kitchen Staff"){
   const next=o.order_status==="Pending"?"Confirmed":o.order_status==="Confirmed"?"Preparing":o.order_status==="Preparing"?"Ready":null;
   actions=next?`<div class="staff-actions"><span class="staff-muted">Next step: ${next}</span><button class="staff-btn" data-status="${next}" data-id="${o.id}">Update to ${next}</button></div>`:"";
  } else {
   actions=`<div class="staff-actions">${pay!=="Verified"?`<button class="staff-btn" data-pay="${o.id}">Verify Payment</button>`:'<span class="staff-muted">Payment Verified ✓</span>'}${o.order_status==="Ready"&&o.order_method==="Pickup"?`<button class="staff-btn" data-collect="${o.id}">Confirm Order Collection</button>`:o.order_status==="Completed"?'<span class="staff-muted">Collection completed ✓</span>':""}</div>`;
  }
  return `<article class="staff-order"><h3>Order #${esc(o.order_number)}</h3><p><b>Customer:</b> ${esc(o.customer_name)} &nbsp; <b>Phone:</b> ${esc(o.customer_phone)}</p><p><b>Order:</b> ${esc(o.order_method)} &nbsp; <b>Status:</b> <b>${esc(o.order_status)}</b></p><p><b>Payment:</b> ${esc(o.payment_method)} — ${esc(pay)}</p><p class="staff-muted"><b>Date:</b> ${esc(o.created_at||"")}</p><ul style="margin:12px 0 0 20px">${items||"<li>No order items</li>"}</ul><p style="margin-top:12px"><b>Total: ${money(o.total)}</b></p>${actions}</article>`;
 }
 async function dashboard(user){
  const role=user.role;let orders=[];
  try{orders=await loadOrders()}catch(e){app.innerHTML='<div class="staff-wrap"><div class="card-box"><h2>Unable to load orders</h2><p>'+esc(e.message)+'</p><button class="staff-btn" onclick="location.reload()">Retry</button></div></div>';return}
  const visible=role==="Kitchen Staff"?orders.filter(o=>["Pending","Confirmed","Preparing"].includes(o.order_status)):orders.filter(o=>["Pending","Confirmed","Preparing","Ready"].includes(o.order_status));
  app.innerHTML=`<header class="staff-top"><h2>He&amp;She Coffee | ${role==="Kitchen Staff"?"Kitchen Dashboard":"Cashier / Barista Dashboard"}</h2><div><a href="#" id="staffLogout">Logout</a></div></header><main class="staff-wrap"><h1 style="font:700 40px 'Playfair Display',serif;color:#6F4E37;margin-bottom:8px">Welcome, He&amp;She ${role==="Kitchen Staff"?"Kitchen Staff":"Cashier / Barista"}</h1><h2 style="font:700 30px 'Playfair Display',serif;color:#6F4E37;margin:0 0 8px">${role==="Kitchen Staff"?"Kitchen Queue":"Cashier / Barista Orders"}</h2><p class="staff-muted">${role==="Kitchen Staff"?"Prepare orders and update their status. Customers can see updates on Track Order.":"Review customer orders, verify payments and confirm pickup collection."}</p><section class="staff-grid"><div class="staff-stat">Orders to process<strong>${visible.length}</strong></div><div class="staff-stat">Pending<strong>${orders.filter(o=>o.order_status==="Pending").length}</strong></div><div class="staff-stat">Ready<strong>${orders.filter(o=>o.order_status==="Ready").length}</strong></div><div class="staff-stat">Completed<strong>${orders.filter(o=>o.order_status==="Completed").length}</strong></div></section><div style="display:flex;justify-content:flex-end"><button class="staff-btn" id="refreshStaff">Refresh Orders</button></div><div id="staffOrders">${visible.length?visible.map(o=>orderCard(o,role)).join(""):'<div class="staff-empty">No orders waiting at the moment.</div>'}</div></main>`;
  document.getElementById("staffLogout").onclick=e=>{e.preventDefault();logout()};
  document.getElementById("refreshStaff").onclick=()=>dashboard(user);
  app.querySelectorAll("[data-status]").forEach(btn=>btn.onclick=async()=>{
   btn.disabled=true;const {error}=await sb().from("orders").update({order_status:btn.dataset.status}).eq("id",Number(btn.dataset.id));
   if(error){notify("Unable to update status: "+error.message);btn.disabled=false;return}notify("Order status updated. Customer can now see the latest status.");await dashboard(user);
  });
  app.querySelectorAll("[data-pay]").forEach(btn=>btn.onclick=async()=>{
   btn.disabled=true;const {error}=await sb().from("payments").update({payment_status:"Verified"}).eq("order_id",Number(btn.dataset.pay));
   if(error){notify("Payment verification failed: "+error.message);btn.disabled=false;return}notify("Payment verified successfully.");await dashboard(user);
  });
  app.querySelectorAll("[data-collect]").forEach(btn=>btn.onclick=async()=>{
   btn.disabled=true;const {error}=await sb().from("orders").update({order_status:"Completed"}).eq("id",Number(btn.dataset.collect));
   if(error){notify("Unable to confirm collection: "+error.message);btn.disabled=false;return}notify("Order collection confirmed.");await dashboard(user);
  });
 }
 async function start(){
  const s=session();if(!s||!roles.includes(s.role)){login();return}
  const {data:user,error}=await sb().from("users").select("id,name,email,role").eq("id",s.id).eq("role",s.role).maybeSingle();
  if(error||!user){logout();return}dashboard(user);
 }
 start();
})();