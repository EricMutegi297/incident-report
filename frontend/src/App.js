// src/App.js
import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { DutyProvider } from './context/DutyContext';
import './App.css';

// 🌐 Public Pages
import Homepage from './components/Homepage';
import AddCase from './components/AddCase';
import CaseStatus from './components/CaseStatus';
import AdminDashboard from './components/AdminDashboard';
import InvestigatorsPage from './components/InvestigatorsPage';
import Register from './components/Register';
import Teams from './components/Teams';
import CasesList from './components/CasesList';
import InvestigatorAuth from './components/InvestigatorAuth';
import ReportGraph from './components/ReportGraph';

// 🕵️‍♂️ Investigator Pages
import InvestigatorSignup from './components/InvestigatorSignup';
import InvestigatorLogin from './components/InvestigatorLogin';
import InvestigatorOtp from './components/InvestigatorOtp';
import InvestigatorOTPVerify from './components/InvestigatorOtpVerify';
import InvestigatorDashboard from './components/InvestigatorDashboard';
import Personnel from './components/Personnel';
import Duties from './components/Duties';

// Newly added Dashboards for Co and Legal Departments
import CoDashboard from './components/CoDashboard';
import LegalDashboard from './components/LegalDashboard';

function App() {
  useEffect(() => {
    console.log('%c[App] Mounted', 'color: green; font-weight: bold;');
  }, []);

  const logRoute = (routeName) => {
    console.log(`%c[Route] Rendering → ${routeName}`, 'color: blue; font-weight: bold;');
    return true;
  };

  return (
    <DutyProvider>
      {console.log('%c[App] DutyProvider loaded', 'color: purple; font-weight: bold;')}
      <Router>
        {console.log('%c[App] Router mounted', 'color: orange; font-weight: bold;')}
        <div className="App">
          <Routes>
            {/* 🌐 Public Routes */}
            <Route path="/" element={logRoute('Homepage') && <Homepage />} />
            <Route path="/report" element={logRoute('AddCase') && <AddCase />} />
            <Route path="/case-status" element={logRoute('CaseStatus') && <CaseStatus />} />
            <Route path="/register" element={logRoute('Register') && <Register />} />
            <Route path="/admin-dashboard" element={logRoute('AdminDashboard') && <AdminDashboard />} />
            <Route path="/investigators" element={logRoute('InvestigatorsPage') && <InvestigatorsPage />} />
            <Route path="/teams" element={logRoute('Teams') && <Teams />} />
            <Route path="/cases" element={logRoute('CasesList') && <CasesList />} />
            <Route path="/investigator-auth" element={logRoute('InvestigatorAuth') && <InvestigatorAuth />} />
            <Route path="/reports/graphs" element={logRoute('ReportGraph') && <ReportGraph />} />

            {/* 🕵️‍♂️ Investigator Auth & Dashboard */}
            <Route path="/investigator-signup" element={logRoute('InvestigatorSignup') && <InvestigatorSignup />} />
            <Route path="/investigator-login" element={logRoute('InvestigatorLogin') && <InvestigatorLogin />} />
            <Route path="/investigator-otp" element={logRoute('InvestigatorOtp') && <InvestigatorOtp />} />
            <Route path="/investigator-otp-verify" element={logRoute('InvestigatorOTPVerify') && <InvestigatorOTPVerify />} />
            <Route path="/investigator-dashboard" element={logRoute('InvestigatorDashboard') && <InvestigatorDashboard />} />

            {/* Personnel and Duties */}
            <Route path="/personnel" element={logRoute('Personnel') && <Personnel />} />
            <Route path="/duties" element={logRoute('Duties') && <Duties />} />

            {/* Co and Legal Department Dashboards */}
            <Route path="/co-dashboard" element={logRoute('CoDashboard') && <CoDashboard />} />
            <Route path="/legal-dashboard" element={logRoute('LegalDashboard') && <LegalDashboard />} />

            {/* ⚠️ Catch-all */}
            <Route path="*" element={logRoute('404') && <div>404: Page Not Found</div>} />
          </Routes>
        </div>
      </Router>
    </DutyProvider>
  );
}

export default App;
