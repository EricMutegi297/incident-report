import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, Pie, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { toast } from 'react-toastify';
import * as XLSX from 'xlsx';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

ChartJS.register(
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ChartDataLabels
);

const ReportGraph = () => {
  const navigate = useNavigate();
  const chartRef = useRef(null);
  const [filter, setFilter] = useState('all');
  const [stats, setStats] = useState({
    newIncidents: 0,
    totalIncidents: 0,
    completedIncidents: 0,
    underInvestigation: 0,
    pendingIncidents: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) throw new Error('Unauthorized. Please log in.');

        const response = await fetch(`http://localhost:5000/api/cases/stats?filter=${filter}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) throw new Error('Failed to fetch statistics');

        const data = await response.json();
        setStats(data);
        setLoading(false);
      } catch (err) {
        toast.error(err.message);
        setLoading(false);
      }
    };

    fetchStats();
  }, [filter]);

  const calculatePercentage = (value) => {
    const total = stats.totalIncidents || 1; // Prevent division by zero
    return ((value / total) * 100).toFixed(1);
  };

  const labels = ['New', 'Under Investigation', 'Pending', 'Case Closed'];
  const rawData = [
    stats.newIncidents,
    stats.underInvestigation,
    stats.pendingIncidents,
    stats.completedIncidents,
  ];
  const caseData = rawData.map((val) => parseFloat(calculatePercentage(val)));

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, font: { size: 18 } },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const value = rawData[ctx.dataIndex];
            const percentage = caseData[ctx.dataIndex];
            const label = ctx.label;
            return `${label}: ${value} (${percentage}%)`;
          },
        },
      },
      datalabels: {
        color: '#000',
        font: { size: 13 },
        formatter: (value, ctx) => `${value}%`,
        display: true,
        anchor: 'end',
        align: 'end',
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        title: { display: true, text: 'Percentage (%)' },
      },
      x: {
        title: { display: true, text: 'Status' },
      },
    },
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        'New Incidents': stats.newIncidents,
        'Under Investigation': stats.underInvestigation,
        'Pending': stats.pendingIncidents,
        'Case Closed': stats.completedIncidents,
        'Total Incidents': stats.totalIncidents,
      },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Case Stats');
    XLSX.writeFile(wb, 'case_statistics.xlsx');
  };

  const handleExportPDF = async () => {
    const canvas = await html2canvas(chartRef.current);
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF();
    const width = pdf.internal.pageSize.getWidth();
    const height = (canvas.height * width) / canvas.width;
    pdf.addImage(imgData, 'PNG', 0, 10, width, height);
    pdf.save('case_statistics.pdf');
  };

  if (loading) return <div style={{ textAlign: 'center', marginTop: '50px' }}>Loading...</div>;

  return (
    <div style={{ padding: '20px', backgroundColor: '#f1f1f1', minHeight: '100vh' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Case Analytics Dashboard</h2>
        <button
          onClick={() => {
            localStorage.removeItem('token');
            navigate('/');
            toast.info('Logged out');
          }}
          style={{ padding: '8px 16px', background: '#007bff', color: '#fff', border: 'none', borderRadius: 4 }}
        >
          Logout
        </button>
      </header>

      <div style={{ margin: '20px 0', display: 'flex', gap: '20px' }}>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All Time</option>
          <option value="daily">Today</option>
          <option value="weekly">This Week</option>
          <option value="monthly">This Month</option>
          <option value="yearly">This Year</option>
        </select>
        <button onClick={handleExportExcel}>Export to Excel</button>
        <button onClick={handleExportPDF}>Export to PDF</button>
      </div>

      <div ref={chartRef}>
        <h3>Total Incidents: {stats.totalIncidents}</h3>

        {/* BAR CHART */}
        <div style={{ marginTop: '30px' }}>
          <Bar
            data={{
              labels,
              datasets: [
                {
                  label: 'Percentage of Total Incidents',
                  data: caseData,
                  backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0'],
                },
              ],
            }}
            options={{
              ...chartOptions,
              plugins: {
                ...chartOptions.plugins,
                title: {
                  ...chartOptions.plugins.title,
                  text: 'Bar Chart - % of Total Incidents',
                },
              },
            }}
          />
        </div>

        {/* PIE CHART */}
        <div style={{ marginTop: '40px' }}>
          <Pie
            data={{
              labels,
              datasets: [
                {
                  data: caseData,
                  backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0'],
                },
              ],
            }}
            options={{
              ...chartOptions,
              plugins: {
                ...chartOptions.plugins,
                title: {
                  ...chartOptions.plugins.title,
                  text: 'Pie Chart - Case Distribution (%)',
                },
              },
              scales: {},
            }}
          />
        </div>

        {/* LINE CHART */}
        <div style={{ marginTop: '40px' }}>
          <Line
            data={{
              labels,
              datasets: [
                {
                  label: 'Trend (% of Total Incidents)',
                  data: caseData,
                  fill: false,
                  borderColor: '#007bff',
                  tension: 0.3,
                },
              ],
            }}
            options={{
              ...chartOptions,
              plugins: {
                ...chartOptions.plugins,
                title: {
                  ...chartOptions.plugins.title,
                  text: 'Line Chart - Case Trends (%)',
                },
              },
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default ReportGraph;
