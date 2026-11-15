import{d as A,B as S,j as e}from"./index-CAZRt9x8.js";import{r as c}from"./react-vendor-Bp5nBQdn.js";import{f as C,n as H}from"./BusMap-Di6Z1OIQ.js";import{F as Y,R as J}from"./Dashboard-6LTKGQ3N.js";import{D as T}from"./download-CpegulCe.js";import{P as R}from"./printer-D48OQay2.js";import{S as K}from"./search-CHm1Zb39.js";import"./recharts-vendor-CpJ5vuGH.js";import"./x-BKnY9Lj1.js";import"./loader-2-DtEEQBdt.js";import"./leaflet-vendor-BPd_ycTw.js";import"./NavigationLayout-omG_uGrR.js";import"./bus-DIie7vzN.js";import"./users-CZM2IZ46.js";import"./history-CRwBDSZY.js";import"./bell-DSnX0cua.js";import"./shield-alert-DFA7beFu.js";import"./check-circle-2-wF4IY3wK.js";function I(l,g){const n=new Blob([g],{type:"text/csv;charset=utf-8;"}),m=URL.createObjectURL(n),p=document.createElement("a");p.setAttribute("href",m),p.setAttribute("download",l),document.body.appendChild(p),p.click(),document.body.removeChild(p),URL.revokeObjectURL(m)}function D(l,g){let n=document.getElementById("saferide-report-print-iframe");n||(n=document.createElement("iframe"),n.id="saferide-report-print-iframe",n.style.position="fixed",n.style.right="0",n.style.bottom="0",n.style.width="0",n.style.height="0",n.style.border="0",n.style.visibility="hidden",document.body.appendChild(n));const m=n.contentWindow.document;m.open(),m.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${l}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 24px; color: #07090e; }
          .header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 20px; }
          .header h1 { margin: 0 0 4px; font-size: 20px; color: #07090e; }
          .header p { margin: 0; font-size: 12px; color: #64748b; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 12px; }
          th { background: #f1f5f9; text-align: left; padding: 8px; border: 1px solid #cbd5e1; font-weight: 600; }
          td { padding: 6px 8px; border: 1px solid #e2e8f0; }
          .footer { margin-top: 24px; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 8px; }
          @media print { body { margin: 0; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>SafeRide Transportation System — ${l}</h1>
          <p>Generated: ${new Date().toLocaleString()} | Official Administrative Operational Audit</p>
        </div>
        ${g}
        <div class="footer">
          SafeRide Student Transit Management Console · Confidential Administrative Record
        </div>
      </body>
    </html>
  `),m.close(),setTimeout(()=>{n.contentWindow.focus(),n.contentWindow.print()},250)}function ue(){const[l,g]=c.useState("attendance"),[n,m]=c.useState(!1),[p,E]=c.useState({summary:{},students:[]}),[L,O]=c.useState([]),[k,M]=c.useState([]),[y,v]=c.useState(""),[h,j]=c.useState("all"),[w,U]=c.useState("all"),$=c.useCallback(async()=>{var t,a,s;m(!0);try{const[d,r,o]=await Promise.all([A.get("/api/admin/attendance").catch(()=>({data:{data:{summary:{},students:[]}}})),A.get("/api/admin/alerts").catch(()=>({data:{data:[]}})),A.get("/api/admin/trips").catch(()=>({data:{data:[]}}))]);E(((t=d.data)==null?void 0:t.data)||{summary:{},students:[]}),O(Array.isArray((a=r.data)==null?void 0:a.data)?r.data.data:r.data||[]),M(Array.isArray((s=o.data)==null?void 0:s.data)?o.data.data:o.data||[])}catch{S.error("Failed to load operational report data")}finally{m(!1)}},[]);c.useEffect(()=>{$()},[$]);const u=c.useMemo(()=>(p.students||[]).filter(a=>{var d,r,o,i,x,b,B,P,F;if(h!=="all"&&a.boardingStatus!==h)return!1;const s=y.toLowerCase().trim();return s?((d=a.name)==null?void 0:d.toLowerCase().includes(s))||((r=a.rollNumber)==null?void 0:r.toLowerCase().includes(s))||((o=a.grade)==null?void 0:o.toLowerCase().includes(s))||((x=(i=a.busId)==null?void 0:i.busNumber)==null?void 0:x.toLowerCase().includes(s))||((B=(b=a.stopId)==null?void 0:b.name)==null?void 0:B.toLowerCase().includes(s))||((F=(P=a.parentId)==null?void 0:P.name)==null?void 0:F.toLowerCase().includes(s)):!0}),[p.students,y,h]),f=c.useMemo(()=>L.filter(t=>{var s,d,r,o;if(w!=="all"&&t.severity!==w||h==="unresolved"&&t.isResolved||h==="resolved"&&!t.isResolved)return!1;const a=y.toLowerCase().trim();return a?((s=t.type)==null?void 0:s.toLowerCase().includes(a))||((d=t.message)==null?void 0:d.toLowerCase().includes(a))||((o=(r=t.busId)==null?void 0:r.busNumber)==null?void 0:o.toLowerCase().includes(a)):!0}),[L,y,w,h]),N=c.useMemo(()=>k.filter(t=>{var s,d,r,o,i,x,b;const a=y.toLowerCase().trim();return a?((d=(s=t.busId)==null?void 0:s.busNumber)==null?void 0:d.toLowerCase().includes(a))||((o=(r=t.driverId)==null?void 0:r.name)==null?void 0:o.toLowerCase().includes(a))||((x=(i=t.routeId)==null?void 0:i.name)==null?void 0:x.toLowerCase().includes(a))||((b=t.status)==null?void 0:b.toLowerCase().includes(a)):!0}),[k,y]),V=()=>{const t=["Student Name","Roll Number","Grade","Assigned Bus","Assigned Stop","Boarding Status","Boarded At","Deboarded At","Parent Name","Parent Phone"],a=u.map(r=>{var o,i,x,b;return[`"${r.name||""}"`,`"${r.rollNumber||""}"`,`"${r.grade||""}"`,`"${((o=r.busId)==null?void 0:o.busNumber)||"Unassigned"}"`,`"${((i=r.stopId)==null?void 0:i.name)||"Unassigned"}"`,`"${r.boardingStatus||"waiting"}"`,`"${r.boardedAt?new Date(r.boardedAt).toLocaleTimeString():"—"}"`,`"${r.deboaredAt?new Date(r.deboaredAt).toLocaleTimeString():"—"}"`,`"${((x=r.parentId)==null?void 0:x.name)||"—"}"`,`"${((b=r.parentId)==null?void 0:b.phone)||"—"}"`]}),s=[t.join(","),...a.map(r=>r.join(","))].join(`
`),d=new Date().toISOString().slice(0,10);I(`SafeRide-Attendance-Report-${d}.csv`,s),S.success("Attendance report downloaded as CSV")},G=()=>{const t=u.map(s=>{var d,r,o,i;return`
        <tr>
          <td><strong>${s.name}</strong></td>
          <td>${s.rollNumber||"—"}</td>
          <td>${s.grade||"—"}</td>
          <td>${((d=s.busId)==null?void 0:d.busNumber)||"—"}</td>
          <td>${((r=s.stopId)==null?void 0:r.name)||"—"}</td>
          <td>${s.boardingStatus||"waiting"}</td>
          <td>${s.boardedAt?new Date(s.boardedAt).toLocaleTimeString():"—"}</td>
          <td>${s.deboaredAt?new Date(s.deboaredAt).toLocaleTimeString():"—"}</td>
          <td>${((o=s.parentId)==null?void 0:o.name)||"—"} (${((i=s.parentId)==null?void 0:i.phone)||"—"})</td>
        </tr>
      `}).join(""),a=`
      <div>
        <p><strong>Total Students:</strong> ${u.length} | <strong>Boarded:</strong> ${u.filter(s=>s.boardingStatus==="boarded").length} | <strong>Deboarded:</strong> ${u.filter(s=>s.boardingStatus==="deboarded").length} | <strong>Waiting:</strong> ${u.filter(s=>s.boardingStatus==="waiting"||!s.boardingStatus).length}</p>
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Roll No</th>
              <th>Grade</th>
              <th>Bus</th>
              <th>Stop</th>
              <th>Status</th>
              <th>Boarded</th>
              <th>Deboarded</th>
              <th>Parent Contact</th>
            </tr>
          </thead>
          <tbody>
            ${t||'<tr><td colspan="9">No student records match filter.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;D("Student Transit & Attendance Audit Report",a)},z=()=>{const t=["Type","Severity","Bus","Message","Coordinates","Time","Status"],a=f.map(r=>{var o;return[`"${r.type||"alert"}"`,`"${r.severity||"low"}"`,`"${((o=r.busId)==null?void 0:o.busNumber)||"—"}"`,`"${(r.message||"").replace(/"/g,'""')}"`,`"${typeof r.lat=="number"?`${r.lat.toFixed(4)}, ${r.lng.toFixed(4)}`:"—"}"`,`"${r.createdAt?new Date(r.createdAt).toLocaleString():"—"}"`,`"${r.isResolved?"Resolved":"Unresolved"}"`]}),s=[t.join(","),...a.map(r=>r.join(","))].join(`
`),d=new Date().toISOString().slice(0,10);I(`SafeRide-Safety-Incidents-${d}.csv`,s),S.success("Safety incidents report downloaded as CSV")},W=()=>{const t=f.map(s=>{var d;return`
        <tr>
          <td><strong>${s.type}</strong></td>
          <td>${s.severity}</td>
          <td>${((d=s.busId)==null?void 0:d.busNumber)||"—"}</td>
          <td>${s.message||"—"}</td>
          <td>${typeof s.lat=="number"?`${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}`:"—"}</td>
          <td>${s.createdAt?new Date(s.createdAt).toLocaleString():"—"}</td>
          <td>${s.isResolved?"Resolved":"Active"}</td>
        </tr>
      `}).join(""),a=`
      <div>
        <p><strong>Total Incidents:</strong> ${f.length} | <strong>Unresolved:</strong> ${f.filter(s=>!s.isResolved).length}</p>
        <table>
          <thead>
            <tr>
              <th>Type</th>
              <th>Severity</th>
              <th>Bus</th>
              <th>Message</th>
              <th>GPS Coordinates</th>
              <th>Occurred At</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${t||'<tr><td colspan="7">No safety incidents match filter.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;D("Fleet Safety & Incident Audit Report",a)},_=()=>{const t=["Trip ID","Bus","Driver","Route","Start Time","End Time","Status","Missed Students"],a=N.map(r=>{var o,i,x;return[`"${H(r)}"`,`"${((o=r.busId)==null?void 0:o.busNumber)||"—"}"`,`"${((i=r.driverId)==null?void 0:i.name)||"—"}"`,`"${((x=r.routeId)==null?void 0:x.name)||"—"}"`,`"${r.startTime?new Date(r.startTime).toLocaleString():"—"}"`,`"${r.endTime?new Date(r.endTime).toLocaleString():"—"}"`,`"${r.status||"completed"}"`,`"${Array.isArray(r.studentsNotDeboarded)?r.studentsNotDeboarded.length:0}"`]}),s=[t.join(","),...a.map(r=>r.join(","))].join(`
`),d=new Date().toISOString().slice(0,10);I(`SafeRide-Trip-Operations-${d}.csv`,s),S.success("Trip operations report downloaded as CSV")},q=()=>{const t=N.map(s=>{var d,r,o;return`
        <tr>
          <td>${((d=s.busId)==null?void 0:d.busNumber)||"—"}</td>
          <td>${((r=s.driverId)==null?void 0:r.name)||"—"}</td>
          <td>${((o=s.routeId)==null?void 0:o.name)||"—"}</td>
          <td>${s.startTime?new Date(s.startTime).toLocaleTimeString():"—"}</td>
          <td>${s.endTime?new Date(s.endTime).toLocaleTimeString():"In Progress"}</td>
          <td>${s.status||"completed"}</td>
          <td>${Array.isArray(s.studentsNotDeboarded)?s.studentsNotDeboarded.length:0}</td>
        </tr>
      `}).join(""),a=`
      <div>
        <p><strong>Total Trips Recorded:</strong> ${N.length}</p>
        <table>
          <thead>
            <tr>
              <th>Bus</th>
              <th>Driver</th>
              <th>Route</th>
              <th>Start Time</th>
              <th>End Time</th>
              <th>Status</th>
              <th>Missed Child Check</th>
            </tr>
          </thead>
          <tbody>
            ${t||'<tr><td colspan="7">No trip logs match filter.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;D("Fleet Trip Operations Summary Report",a)};return e.jsxs("div",{className:"space-y-6",children:[e.jsxs("div",{className:"bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4",children:[e.jsxs("div",{children:[e.jsxs("h3",{className:"text-gray-900 flex items-center gap-2.5 tracking-tight",children:[e.jsx(Y,{className:"w-5 h-5 text-teal-400"}),e.jsx("span",{children:"Operational Reports & Official Audits"})]}),e.jsx("p",{className:"text-xs text-gray-500 mt-1",children:"Export structured CSV data files or print formal administrative compliance rosters."})]}),e.jsxs("div",{className:"flex flex-wrap items-center gap-2.5",children:[e.jsxs("div",{className:"flex items-center bg-gray-50 p-1 rounded-xl border border-gray-200",children:[e.jsx("button",{type:"button",onClick:()=>{g("attendance"),v(""),j("all")},className:`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${l==="attendance"?"bg-teal-600 text-white shadow-subtle":"text-gray-500 hover:text-gray-900"}`,children:"Attendance Roster"}),e.jsx("button",{type:"button",onClick:()=>{g("safety"),v(""),j("all")},className:`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${l==="safety"?"bg-teal-600 text-white shadow-subtle":"text-gray-500 hover:text-gray-900"}`,children:"Safety Audit Log"}),e.jsx("button",{type:"button",onClick:()=>{g("trips"),v(""),j("all")},className:`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${l==="trips"?"bg-teal-600 text-white shadow-subtle":"text-gray-500 hover:text-gray-900"}`,children:"Trip Operations"})]}),l==="attendance"&&e.jsxs(e.Fragment,{children:[e.jsxs("button",{type:"button",onClick:V,className:"h-10 px-4 rounded-xl bg-gray-50 hover:bg-white/[0.06] border border-gray-200 text-gray-700 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2",title:"Export filtered records to CSV",children:[e.jsx(T,{className:"w-4 h-4 text-teal-400"}),e.jsx("span",{children:"Export CSV"})]}),e.jsxs("button",{type:"button",onClick:G,className:"h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle flex items-center gap-2 active:scale-[0.99]",title:"Print official report",children:[e.jsx(R,{className:"w-4 h-4"}),e.jsx("span",{children:"Print Roster"})]})]}),l==="safety"&&e.jsxs(e.Fragment,{children:[e.jsxs("button",{type:"button",onClick:z,className:"h-10 px-4 rounded-xl bg-gray-50 hover:bg-white/[0.06] border border-gray-200 text-gray-700 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2",children:[e.jsx(T,{className:"w-4 h-4 text-teal-400"}),e.jsx("span",{children:"Export CSV"})]}),e.jsxs("button",{type:"button",onClick:W,className:"h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle flex items-center gap-2 active:scale-[0.99]",children:[e.jsx(R,{className:"w-4 h-4"}),e.jsx("span",{children:"Print Incident Log"})]})]}),l==="trips"&&e.jsxs(e.Fragment,{children:[e.jsxs("button",{type:"button",onClick:_,className:"h-10 px-4 rounded-xl bg-gray-50 hover:bg-white/[0.06] border border-gray-200 text-gray-700 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2",children:[e.jsx(T,{className:"w-4 h-4 text-teal-400"}),e.jsx("span",{children:"Export CSV"})]}),e.jsxs("button",{type:"button",onClick:q,className:"h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle flex items-center gap-2 active:scale-[0.99]",children:[e.jsx(R,{className:"w-4 h-4"}),e.jsx("span",{children:"Print Summary"})]})]}),e.jsx("button",{type:"button",onClick:$,disabled:n,className:"h-10 w-10 flex items-center justify-center text-gray-500 hover:text-gray-900 rounded-xl bg-gray-50 border border-gray-200 hover:bg-white/[0.06] transition-colors",title:"Refresh records",children:e.jsx(J,{className:`w-4 h-4 ${n?"animate-spin text-teal-400":""}`})})]})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-gray-200 rounded-2xl p-5 shadow-sm",children:[e.jsxs("div",{className:"relative flex-1 max-w-md",children:[e.jsx(K,{className:"w-4 h-4 absolute left-3.5 top-3.5 text-gray-400"}),e.jsx("input",{type:"text",value:y,onChange:t=>v(t.target.value),placeholder:l==="attendance"?"Search student name, roll number, bus...":l==="safety"?"Search incident type, message, bus...":"Search bus, driver, route...",className:"w-full h-11 pl-10 pr-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 placeholder-gray-400 font-medium transition-all"})]}),e.jsxs("div",{className:"flex flex-wrap items-center gap-2.5",children:[l==="attendance"&&e.jsxs("select",{value:h,onChange:t=>j(t.target.value),className:"h-11 px-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 font-medium",children:[e.jsx("option",{value:"all",children:"All Boarding States"}),e.jsx("option",{value:"waiting",children:"Waiting at stop"}),e.jsx("option",{value:"boarded",children:"Boarded on bus"}),e.jsx("option",{value:"deboarded",children:"Safely deboarded"})]}),l==="safety"&&e.jsxs(e.Fragment,{children:[e.jsxs("select",{value:w,onChange:t=>U(t.target.value),className:"h-11 px-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 font-medium",children:[e.jsx("option",{value:"all",children:"All Severities"}),e.jsx("option",{value:"critical",children:"Critical"}),e.jsx("option",{value:"high",children:"High"}),e.jsx("option",{value:"medium",children:"Medium"}),e.jsx("option",{value:"low",children:"Low"})]}),e.jsxs("select",{value:h,onChange:t=>j(t.target.value),className:"h-11 px-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 font-medium",children:[e.jsx("option",{value:"all",children:"All Statuses"}),e.jsx("option",{value:"unresolved",children:"Unresolved"}),e.jsx("option",{value:"resolved",children:"Resolved"})]})]})]})]}),l==="attendance"&&e.jsx("div",{className:"bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm",children:e.jsx("div",{className:"overflow-x-auto",children:e.jsxs("table",{className:"w-full text-left text-xs sm:text-sm",children:[e.jsx("thead",{className:"bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold uppercase text-xs",children:e.jsxs("tr",{children:[e.jsx("th",{className:"py-3.5 px-4",children:"Student"}),e.jsx("th",{className:"py-3.5 px-4",children:"Roll & Grade"}),e.jsx("th",{className:"py-3.5 px-4",children:"Bus & Stop"}),e.jsx("th",{className:"py-3.5 px-4",children:"Boarding Status"}),e.jsx("th",{className:"py-3.5 px-4",children:"Boarded"}),e.jsx("th",{className:"py-3.5 px-4",children:"Deboarded"}),e.jsx("th",{className:"py-3.5 px-4",children:"Parent Contact"})]})}),e.jsx("tbody",{className:"divide-y divide-gray-100 text-gray-900",children:u.length===0?e.jsx("tr",{children:e.jsx("td",{colSpan:7,className:"py-12 text-center text-gray-500 text-xs sm:text-sm",children:"No student attendance records match the specified filters."})}):u.map(t=>{var s,d,r,o;const a=t.boardingStatus||"waiting";return e.jsxs("tr",{className:"hover:bg-gray-50/80 transition-colors",children:[e.jsx("td",{className:"py-3.5 px-4 font-bold",children:t.name}),e.jsxs("td",{className:"py-3.5 px-4 font-mono text-gray-600",children:[t.rollNumber," ",t.grade&&`· Grade ${t.grade}`]}),e.jsxs("td",{className:"py-3.5 px-4",children:[e.jsx("div",{className:"font-semibold text-teal-300 font-mono",children:((s=t.busId)==null?void 0:s.busNumber)||"—"}),e.jsx("div",{className:"text-[11px] text-gray-500",children:((d=t.stopId)==null?void 0:d.name)||"—"})]}),e.jsx("td",{className:"py-3.5 px-4",children:e.jsx("span",{className:`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${a==="boarded"?"bg-teal-500/20 text-teal-300 border-teal-500/30":a==="deboarded"?"bg-emerald-500/20 text-emerald-300 border-emerald-500/30":"bg-amber-500/20 text-amber-300 border-amber-500/30"}`,children:a==="boarded"?"Boarded":a==="deboarded"?"Deboarded":"Waiting"})}),e.jsx("td",{className:"py-3.5 px-4 font-mono text-gray-600",children:t.boardedAt?new Date(t.boardedAt).toLocaleTimeString():"—"}),e.jsx("td",{className:"py-3.5 px-4 font-mono text-gray-600",children:t.deboardedAt||t.deboaredAt?new Date(t.deboardedAt||t.deboaredAt).toLocaleTimeString():"—"}),e.jsxs("td",{className:"py-3.5 px-4",children:[e.jsx("div",{className:"font-medium text-gray-700",children:((r=t.parentId)==null?void 0:r.name)||"—"}),e.jsx("div",{className:"text-[11px] text-gray-500 font-mono",children:((o=t.parentId)==null?void 0:o.phone)||"—"})]})]},t._id)})})]})})}),l==="safety"&&e.jsx("div",{className:"bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm",children:e.jsx("div",{className:"overflow-x-auto",children:e.jsxs("table",{className:"w-full text-left text-xs sm:text-sm",children:[e.jsx("thead",{className:"bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold uppercase text-xs",children:e.jsxs("tr",{children:[e.jsx("th",{className:"py-3.5 px-4",children:"Incident Type"}),e.jsx("th",{className:"py-3.5 px-4",children:"Severity"}),e.jsx("th",{className:"py-3.5 px-4",children:"Bus"}),e.jsx("th",{className:"py-3.5 px-4",children:"Incident Details"}),e.jsx("th",{className:"py-3.5 px-4",children:"GPS Location"}),e.jsx("th",{className:"py-3.5 px-4",children:"Occurred At"}),e.jsx("th",{className:"py-3.5 px-4",children:"Status"})]})}),e.jsx("tbody",{className:"divide-y divide-gray-100 text-gray-900",children:f.length===0?e.jsx("tr",{children:e.jsx("td",{colSpan:7,className:"py-12 text-center text-gray-500 text-xs sm:text-sm",children:"No safety incidents match the specified filters."})}):f.map(t=>{var a,s;return e.jsxs("tr",{className:"hover:bg-gray-50/80 transition-colors",children:[e.jsx("td",{className:"py-3.5 px-4 font-mono font-bold capitalize",children:(a=t.type)==null?void 0:a.replace("_"," ")}),e.jsx("td",{className:"py-3.5 px-4",children:e.jsx("span",{className:`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${t.severity==="critical"?"bg-red-500/20 text-red-300 border-red-500/30":t.severity==="high"?"bg-amber-500/20 text-amber-300 border-amber-500/30":"bg-teal-500/20 text-teal-300 border-teal-500/30"}`,children:t.severity})}),e.jsx("td",{className:"py-3.5 px-4 font-mono font-semibold text-teal-300",children:((s=t.busId)==null?void 0:s.busNumber)||"—"}),e.jsx("td",{className:"py-3.5 px-4 max-w-sm text-gray-700 leading-relaxed",children:t.message}),e.jsx("td",{className:"py-3.5 px-4 font-mono text-xs text-gray-500",children:typeof t.lat=="number"&&typeof t.lng=="number"?`${t.lat.toFixed(4)}, ${t.lng.toFixed(4)}`:"—"}),e.jsx("td",{className:"py-3.5 px-4 font-mono text-xs text-gray-500",children:t.createdAt?C(t.createdAt):"—"}),e.jsx("td",{className:"py-3.5 px-4",children:e.jsx("span",{className:`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${t.isResolved?"text-emerald-400 bg-emerald-500/15 border-emerald-500/30":"text-amber-400 bg-amber-500/15 border-amber-500/30"}`,children:t.isResolved?"Resolved":"Active"})})]},t._id)})})]})})}),l==="trips"&&e.jsx("div",{className:"bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm",children:e.jsx("div",{className:"overflow-x-auto",children:e.jsxs("table",{className:"w-full text-left text-xs sm:text-sm",children:[e.jsx("thead",{className:"bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold uppercase text-xs",children:e.jsxs("tr",{children:[e.jsx("th",{className:"py-3.5 px-4",children:"Bus"}),e.jsx("th",{className:"py-3.5 px-4",children:"Driver"}),e.jsx("th",{className:"py-3.5 px-4",children:"Assigned Route"}),e.jsx("th",{className:"py-3.5 px-4",children:"Start Time"}),e.jsx("th",{className:"py-3.5 px-4",children:"End Time"}),e.jsx("th",{className:"py-3.5 px-4",children:"Status"}),e.jsx("th",{className:"py-3.5 px-4",children:"Missed Students"})]})}),e.jsx("tbody",{className:"divide-y divide-gray-100 text-gray-900",children:N.length===0?e.jsx("tr",{children:e.jsx("td",{colSpan:7,className:"py-12 text-center text-gray-500 text-xs sm:text-sm",children:"No trip operational records found."})}):N.map(t=>{var a,s,d;return e.jsxs("tr",{className:"hover:bg-gray-50/80 transition-colors",children:[e.jsx("td",{className:"py-3.5 px-4 font-mono font-bold text-teal-300",children:((a=t.busId)==null?void 0:a.busNumber)||"—"}),e.jsx("td",{className:"py-3.5 px-4 font-medium text-gray-700",children:((s=t.driverId)==null?void 0:s.name)||"—"}),e.jsx("td",{className:"py-3.5 px-4 text-gray-600",children:((d=t.routeId)==null?void 0:d.name)||"—"}),e.jsx("td",{className:"py-3.5 px-4 font-mono text-gray-500",children:t.startTime?C(t.startTime):"—"}),e.jsx("td",{className:"py-3.5 px-4 font-mono text-gray-500",children:t.endTime?C(t.endTime):e.jsx("span",{className:"text-teal-400 font-semibold",children:"In Progress"})}),e.jsx("td",{className:"py-3.5 px-4",children:e.jsx("span",{className:`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${t.status==="completed"?"text-gray-600 bg-white/[0.05] border-gray-200":"text-emerald-400 bg-emerald-500/15 border-emerald-500/30"}`,children:t.status})}),e.jsx("td",{className:"py-3.5 px-4 font-mono",children:Array.isArray(t.studentsNotDeboarded)&&t.studentsNotDeboarded.length>0?e.jsxs("span",{className:"text-red-400 font-bold",children:[t.studentsNotDeboarded.length," Alert!"]}):e.jsx("span",{className:"text-emerald-400",children:"0 (Verified Empty)"})})]},t._id)})})]})})})]})}export{ue as default};
