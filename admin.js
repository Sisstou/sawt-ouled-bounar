const demoReports = [
  {id:"DEMO-001",category:"النظافة والنفايات",summary:"ملاحظة افتراضية حول انتظام رفع النفايات في نقطة عامة.",date:"2026/11/24",status:"new"},
  {id:"DEMO-002",category:"الطرقات والأرصفة",summary:"مثال توضيحي لطلب معاينة مقطع من الطريق.",date:"2026/11/22",status:"review"},
  {id:"DEMO-003",category:"الكهرباء والإنارة",summary:"ملخص افتراضي حول إنارة مساحة عمومية.",date:"2026/11/20",status:"progress"},
  {id:"DEMO-004",category:"مياه الشرب",summary:"مثال غير حقيقي لملاحظة تخص التزود بالمياه.",date:"2026/11/18",status:"done"},
  {id:"DEMO-005",category:"النقل والمواصلات",summary:"ملاحظة نموذجية حول نقطة توقف للنقل.",date:"2026/11/16",status:"review"},
  {id:"DEMO-006",category:"الشواطئ والمساحات",summary:"مثال توضيحي بخصوص نظافة مساحة عامة.",date:"2026/11/14",status:"new"},
  {id:"DEMO-007",category:"الصرف الصحي",summary:"ملخص افتراضي لمعاينة شبكة صرف.",date:"2026/11/12",status:"progress"},
  {id:"DEMO-008",category:"المدارس والمرافق",summary:"مثال افتراضي لملاحظة حول مرفق عمومي.",date:"2026/11/10",status:"done"}
];
const statusInfo = {
  new:{label:"جديد",className:"status-new"},
  review:{label:"قيد المراجعة",className:"status-review"},
  progress:{label:"قيد المعالجة",className:"status-progress"},
  done:{label:"تمت المعالجة",className:"status-done"}
};
function getCategoryData(){
  const counts=demoReports.reduce((result,report)=>{
    result[report.category]=(result[report.category]||0)+1;
    return result;
  },{});
  return Object.entries(counts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"ar"));
}
const pageTitles = {overview:"نظرة عامة",reports:"إدارة الانشغالات",analytics:"الإحصائيات والتحليل",directory:"دليل الخدمات"};
const $ = (selector) => document.querySelector(selector);
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, character => {
  const entities = {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
  return entities[character];
});

function countByStatus(status){return demoReports.filter(report=>report.status===status).length;}
function updateMetrics(){
  $("#metricTotal").textContent=demoReports.length;
  $("#metricNew").textContent=countByStatus("new")+countByStatus("review");
  $("#metricProgress").textContent=countByStatus("progress");
  $("#metricDone").textContent=countByStatus("done");
  $("#navPending").textContent=countByStatus("new")+countByStatus("review");
}
function statusMarkup(status){
  const info=statusInfo[status];
  return '<span class="status-pill '+info.className+'">'+info.label+'</span>';
}
function renderSummary(target){
  const total=demoReports.length;
  $(target).innerHTML=Object.keys(statusInfo).map(key=>{
    const count=countByStatus(key);
    const percent=total?Math.round(count/total*100):0;
    return '<div class="summary-row"><span>'+statusInfo[key].label+'</span><div class="track"><span style="width:'+percent+'%"></span></div><strong>'+count+'</strong></div>';
  }).join("");
}
function renderRecent(){
  $("#recentReports").innerHTML=demoReports.slice(0,4).map(report=>
    '<div class="recent-item"><div><b>'+escapeHTML(report.category)+'</b><p>'+escapeHTML(report.id)+' · '+escapeHTML(report.summary)+'</p></div><div class="recent-meta">'+statusMarkup(report.status)+'</div></div>'
  ).join("");
}
function renderRows(){
  const query=$("#reportSearch").value.trim().toLocaleLowerCase("ar");
  const status=$("#statusFilter").value;
  const category=$("#categoryFilter").value;
  const sort=$("#dateSort").value;
  const rows=demoReports.filter(report=>
    (status==="all"||report.status===status)&&
    (category==="all"||report.category===category)&&
    (report.id.toLocaleLowerCase("ar").includes(query)||report.category.toLocaleLowerCase("ar").includes(query))
  ).sort((a,b)=>sort==="oldest"?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
  $("#reportRows").innerHTML=rows.map(report=>
    '<tr><td><b>'+escapeHTML(report.id)+'</b></td><td>'+escapeHTML(report.category)+'</td><td>'+escapeHTML(report.summary)+'</td><td>'+escapeHTML(report.date)+'</td><td>'+statusMarkup(report.status)+'</td><td><button type="button" class="row-action" data-cycle="'+escapeHTML(report.id)+'">تغيير الحالة</button></td></tr>'
  ).join("");
  $("#emptyMessage").hidden=rows.length!==0;
}
function renderCategories(){
  const categoryData=getCategoryData();
  const max=Math.max(1,...categoryData.map(item=>item[1]));
  $("#categoryBars").innerHTML=categoryData.map(([name,count])=>
    '<div class="bar-row"><span>'+escapeHTML(name)+'</span><div class="bar-track"><span style="width:'+(count/max*100)+'%"></span></div><strong>'+count+'</strong></div>'
  ).join("");
}
function renderAll(){updateMetrics();renderSummary("#statusSummary");renderSummary("#analyticsStatus");renderRecent();renderRows();renderCategories();}
function setSidebarOpen(isOpen){
  $("#sidebar").classList.toggle("open",isOpen);
  $("#mobileMenu").setAttribute("aria-expanded",String(isOpen));
  $("#mobileMenu").setAttribute("aria-label",isOpen?"إغلاق قائمة الإدارة":"فتح قائمة الإدارة");
}
function showView(view){
  document.querySelectorAll(".view").forEach(section=>section.classList.toggle("active",section.id==="view-"+view));
  document.querySelectorAll(".nav-item").forEach(button=>{
    const selected=button.dataset.view===view;
    button.classList.toggle("active",selected);
    if(selected) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
  $("#pageTitle").textContent=pageTitles[view]||pageTitles.overview;
  setSidebarOpen(false);
  if(window.matchMedia("(max-width: 760px)").matches) {
    const target = document.getElementById("view-" + view);
    if(target) {
      if(!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({preventScroll:true});
    }
  }
}
document.querySelectorAll(".nav-item").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view)));
document.querySelectorAll("[data-open]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.open)));
function setupReportFilters(){
  const toolbar=$(".toolbar");
  const categoryLabel=document.createElement("label");
  categoryLabel.className="filter-label";
  categoryLabel.append(document.createTextNode("المجال"));
  const categorySelect=document.createElement("select");
  categorySelect.id="categoryFilter";
  categorySelect.setAttribute("aria-label","تصفية حسب مجال الانشغال");
  categorySelect.add(new Option("كل المجالات","all"));
  [...new Set(demoReports.map(report=>report.category))].sort((a,b)=>a.localeCompare(b,"ar")).forEach(category=>categorySelect.add(new Option(category,category)));
  categoryLabel.append(categorySelect);
  const sortLabel=document.createElement("label");
  sortLabel.className="filter-label";
  sortLabel.append(document.createTextNode("ترتيب التاريخ"));
  const sortSelect=document.createElement("select");
  sortSelect.id="dateSort";
  sortSelect.setAttribute("aria-label","ترتيب الانشغالات حسب التاريخ");
  sortSelect.add(new Option("الأحدث أولاً","newest"));
  sortSelect.add(new Option("الأقدم أولاً","oldest"));
  sortLabel.append(sortSelect);
  toolbar.append(categoryLabel,sortLabel);
  categorySelect.addEventListener("change",renderRows);
  sortSelect.addEventListener("change",renderRows);
}
setupReportFilters();
$("#reportSearch").addEventListener("input",renderRows);
$("#statusFilter").addEventListener("change",renderRows);
$("#reportRows").addEventListener("click",event=>{
  const button=event.target.closest("[data-cycle]");
  if(!button)return;
  const report=demoReports.find(item=>item.id===button.dataset.cycle);
  if(!report)return;
  const order=["new","review","progress","done"];
  report.status=order[(order.indexOf(report.status)+1)%order.length];
  renderAll();
  $("#actionAnnouncement").textContent="تم تحديث الحالة التجريبية للسجل "+report.id+" إلى "+statusInfo[report.status].label+". التغيير محلي وغير محفوظ.";
  const updatedButton=Array.from($("#reportRows").querySelectorAll("[data-cycle]")).find(item=>item.dataset.cycle===report.id);
  if(updatedButton) updatedButton.focus();
  else $("#statusFilter").focus();
});
$("#mobileMenu").addEventListener("click",()=>{
  const open=!$("#sidebar").classList.contains("open");
  setSidebarOpen(open);
  if(open) $("#sidebar .nav-item")?.focus();
});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape" && $("#sidebar").classList.contains("open")){
    setSidebarOpen(false);
    $("#mobileMenu").focus();
  }
});
$("#todayLabel").textContent=new Intl.DateTimeFormat("ar-DZ",{dateStyle:"medium"}).format(new Date());
renderAll();
