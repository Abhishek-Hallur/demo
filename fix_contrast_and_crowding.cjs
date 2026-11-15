const fs = require('fs');
const path = require('path');

// 1. Fix AdminDashboard.jsx
const adminDashPath = path.join(__dirname, 'client', 'src', 'pages', 'admin', 'Dashboard.jsx');
if (fs.existsSync(adminDashPath)) {
  let content = fs.readFileSync(adminDashPath, 'utf8');
  content = content.replace(/bg-red-500\/10 border border-red-500\/30 rounded-2xl p-5 text-white/g, 'bg-red-50 border border-red-200 rounded-2xl p-5 text-red-900');
  content = content.replace(/text-sm font-semibold text-white leading-snug/g, 'text-sm font-semibold text-red-900 leading-snug');
  content = content.replace(/text-3xl font-bold font-mono text-white tabular-nums tracking-tight/g, 'text-3xl font-bold font-mono text-gray-900 tabular-nums tracking-tight');
  content = content.replace(/hover:text-white hover:bg-gray-50/g, 'hover:text-gray-900 hover:bg-gray-100');
  content = content.replace(/text-gray-600 hover:text-white rounded-xl bg-gray-50 hover:bg-gray-50/g, 'text-gray-600 hover:text-gray-900 rounded-xl bg-gray-50 hover:bg-gray-100');
  content = content.replace(/<h3 className="text-base font-bold text-white flex items-center gap-2">/g, '<h3 className="text-base font-bold text-gray-900 flex items-center gap-2">');
  content = content.replace(/<h3 className="text-lg font-bold text-white tracking-tight">/g, '<h3 className="text-lg font-bold text-gray-900 tracking-tight">');
  content = content.replace(/text-red-300 hover:text-white underline/g, 'text-red-600 hover:text-red-800 underline');
  fs.writeFileSync(adminDashPath, content, 'utf8');
  console.log('Fixed AdminDashboard.jsx');
}

// 2. Fix DriverDashboard.jsx
const driverDashPath = path.join(__dirname, 'client', 'src', 'pages', 'driver', 'Dashboard.jsx');
if (fs.existsSync(driverDashPath)) {
  let content = fs.readFileSync(driverDashPath, 'utf8');
  content = content.replace(/bg-red-50 border-2 border-red-300 rounded-2xl p-6 text-white/g, 'bg-red-50 border-2 border-red-300 rounded-2xl p-6 text-red-900');
  content = content.replace(/<h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">/g, '<h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">');
  content = content.replace(/Route: <strong className="text-white">/g, 'Route: <strong className="text-gray-900">');
  content = content.replace(/text-lg sm:text-xl font-bold font-mono text-white tabular-nums/g, 'text-lg sm:text-xl font-bold font-mono text-gray-900 tabular-nums');
  content = content.replace(/<span className="text-3xl font-bold font-mono text-white tabular-nums tracking-tight">\{students\.length\}<\/span>/g, '<span className="text-3xl font-bold font-mono text-gray-900 tabular-nums tracking-tight">{students.length}</span>');
  content = content.replace(/<div className="text-sm font-bold text-white tracking-tight">Scan Student QR Code<\/div>/g, '<div className="text-sm font-bold text-gray-900 tracking-tight">Scan Student QR Code</div>');
  content = content.replace(/<div className="text-sm font-bold text-white tracking-tight">Passenger Manifest<\/div>/g, '<div className="text-sm font-bold text-gray-900 tracking-tight">Passenger Manifest</div>');
  content = content.replace(/<span className="font-bold text-white font-mono">\{gpsStatus\}<\/span>/g, '<span className="font-bold text-gray-900 font-mono">{gpsStatus}</span>');
  content = content.replace(/<h3 className="text-sm font-bold text-white tracking-tight">Today's Duty Itinerary<\/h3>/g, '<h3 className="text-sm font-bold text-gray-900 tracking-tight">Today\'s Duty Itinerary</h3>');
  content = content.replace(/<div className="font-semibold text-white text-sm">/g, '<div className="font-semibold text-gray-900 text-sm">');
  content = content.replace(/<h3 className="text-base font-bold text-white tracking-tight">Student Boarding Manifest<\/h3>/g, '<h3 className="text-base font-bold text-gray-900 tracking-tight">Student Boarding Manifest</h3>');
  content = content.replace(/text-xs sm:text-sm text-white placeholder-slate-500 font-medium transition-all"/g, 'text-xs sm:text-sm text-gray-900 placeholder-gray-400 font-medium transition-all"');
  content = content.replace(/: 'text-gray-500 hover:text-white'/g, ": 'text-gray-500 hover:text-gray-900'");
  content = content.replace(/<div className="text-base font-bold text-white tracking-tight">\{student\.name\}<\/div>/g, '<div className="text-base font-bold text-gray-900 tracking-tight">{student.name}</div>');
  fs.writeFileSync(driverDashPath, content, 'utf8');
  console.log('Fixed DriverDashboard.jsx');
}

// 3. Fix ManageFleetPanel.jsx
const manageFleetPath = path.join(__dirname, 'client', 'src', 'components', 'admin', 'ManageFleetPanel.jsx');
if (fs.existsSync(manageFleetPath)) {
  let content = fs.readFileSync(manageFleetPath, 'utf8');
  content = content.replace(/px-3\.5 text-sm text-white placeholder-slate-500/g, 'px-3.5 text-sm text-gray-900 placeholder-gray-400');
  content = content.replace(/text-white placeholder-slate-500 focus:outline-none/g, 'text-gray-900 placeholder-gray-400 focus:outline-none');
  content = content.replace(/<td className="py-3 px-4 font-semibold text-white">/g, '<td className="py-3 px-4 font-semibold text-gray-900">');
  content = content.replace(/<td className="py-3 px-4 text-white font-medium">/g, '<td className="py-3 px-4 text-gray-800 font-medium">');
  content = content.replace(/<td className="py-3 px-4 font-bold font-mono text-white">/g, '<td className="py-3 px-4 font-bold font-mono text-gray-900">');
  content = content.replace(/divide-y divide-white\/\[0\.06\]/g, 'divide-y divide-gray-100');
  content = content.replace(/hover:bg-white\/\[0\.02\]/g, 'hover:bg-gray-50/80');
  content = content.replace(/hover:bg-white\/\[0\.08\]/g, 'hover:bg-gray-100');
  fs.writeFileSync(manageFleetPath, content, 'utf8');
  console.log('Fixed ManageFleetPanel.jsx');
}

// 4. Fix AlertsPanel.jsx
const alertsPanelPath = path.join(__dirname, 'client', 'src', 'components', 'admin', 'AlertsPanel.jsx');
if (fs.existsSync(alertsPanelPath)) {
  let content = fs.readFileSync(alertsPanelPath, 'utf8');
  content = content.replace(/text-sm font-mono text-white/g, 'text-sm font-mono text-gray-900');
  content = content.replace(/text-xs sm:text-sm text-white focus:border-teal-400/g, 'text-xs sm:text-sm text-gray-900 focus:border-teal-400');
  content = content.replace(/text-xs sm:text-sm text-white placeholder-slate-500/g, 'text-xs sm:text-sm text-gray-900 placeholder-gray-400');
  fs.writeFileSync(alertsPanelPath, content, 'utf8');
  console.log('Fixed AlertsPanel.jsx');
}

// 5. Fix AnalyticsPanel.jsx
const analyticsPanelPath = path.join(__dirname, 'client', 'src', 'components', 'admin', 'AnalyticsPanel.jsx');
if (fs.existsSync(analyticsPanelPath)) {
  let content = fs.readFileSync(analyticsPanelPath, 'utf8');
  content = content.replace(/text-2xl font-semibold font-mono tabular-nums text-white/g, 'text-2xl font-semibold font-mono tabular-nums text-gray-900');
  fs.writeFileSync(analyticsPanelPath, content, 'utf8');
  console.log('Fixed AnalyticsPanel.jsx');
}

// 6. Fix AttendancePanel.jsx
const attendancePanelPath = path.join(__dirname, 'client', 'src', 'components', 'admin', 'AttendancePanel.jsx');
if (fs.existsSync(attendancePanelPath)) {
  let content = fs.readFileSync(attendancePanelPath, 'utf8');
  content = content.replace(/font-bold text-white tracking-tight/g, 'font-bold text-gray-900 tracking-tight');
  content = content.replace(/text-xs sm:text-sm text-white placeholder-slate-500/g, 'text-xs sm:text-sm text-gray-900 placeholder-gray-400');
  content = content.replace(/<td className="py-3 px-4 font-semibold text-white">/g, '<td className="py-3 px-4 font-semibold text-gray-900">');
  content = content.replace(/<td className="py-3 px-4 text-white font-medium">/g, '<td className="py-3 px-4 text-gray-800 font-medium">');
  content = content.replace(/divide-y divide-white\/\[0\.06\]/g, 'divide-y divide-gray-100');
  content = content.replace(/hover:bg-white\/\[0\.02\]/g, 'hover:bg-gray-50/80');
  fs.writeFileSync(attendancePanelPath, content, 'utf8');
  console.log('Fixed AttendancePanel.jsx');
}

// 7. Fix NotificationsPanel.jsx
const notificationsPanelPath = path.join(__dirname, 'client', 'src', 'components', 'admin', 'NotificationsPanel.jsx');
if (fs.existsSync(notificationsPanelPath)) {
  let content = fs.readFileSync(notificationsPanelPath, 'utf8');
  content = content.replace(/text-xs sm:text-sm text-white transition-all/g, 'text-xs sm:text-sm text-gray-900 transition-all');
  content = content.replace(/text-xs sm:text-sm text-white placeholder-slate-500/g, 'text-xs sm:text-sm text-gray-900 placeholder-gray-400');
  fs.writeFileSync(notificationsPanelPath, content, 'utf8');
  console.log('Fixed NotificationsPanel.jsx');
}

// 8. Fix ReportsPanel.jsx
const reportsPanelPath = path.join(__dirname, 'client', 'src', 'components', 'admin', 'ReportsPanel.jsx');
if (fs.existsSync(reportsPanelPath)) {
  let content = fs.readFileSync(reportsPanelPath, 'utf8');
  content = content.replace(/text-xs sm:text-sm text-white placeholder-slate-500/g, 'text-xs sm:text-sm text-gray-900 placeholder-gray-400');
  content = content.replace(/text-xs sm:text-sm text-white font-medium/g, 'text-xs sm:text-sm text-gray-900 font-medium');
  content = content.replace(/<tbody className="divide-y divide-white\/\[0\.05\] text-white">/g, '<tbody className="divide-y divide-gray-100 text-gray-900">');
  content = content.replace(/hover:bg-white\/\[0\.02\]/g, 'hover:bg-gray-50/80');
  fs.writeFileSync(reportsPanelPath, content, 'utf8');
  console.log('Fixed ReportsPanel.jsx');
}

// 9. Fix TripReplayPanel.jsx
const tripReplayPath = path.join(__dirname, 'client', 'src', 'components', 'admin', 'TripReplayPanel.jsx');
if (fs.existsSync(tripReplayPath)) {
  let content = fs.readFileSync(tripReplayPath, 'utf8');
  content = content.replace(/<span className="text-white font-medium">/g, '<span className="text-gray-900 font-medium">');
  content = content.replace(/<div className="text-white font-medium">/g, '<div className="text-gray-900 font-medium">');
  content = content.replace(/<div className="font-mono tabular-nums text-white">/g, '<div className="font-mono tabular-nums text-gray-900">');
  content = content.replace(/<span className="font-mono tabular-nums text-white">/g, '<span className="font-mono tabular-nums text-gray-900">');
  fs.writeFileSync(tripReplayPath, content, 'utf8');
  console.log('Fixed TripReplayPanel.jsx');
}

console.log('All contrast fixes applied successfully!');
