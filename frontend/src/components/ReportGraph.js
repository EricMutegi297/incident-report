import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, Pie } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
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
    pendingLegalApproval: 0,
    approved: 0,
    served: 0,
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

  // Define statuses, excluding TeamOnTheWay
  const labels = [
    'New',
    'Pending',
    'Under Investigation',
    'Pending Legal Approval',
    'Approved',
    'Served',
    'Case Closed',
  ];

  const rawData = [
    stats.newIncidents,
    stats.pendingIncidents,
    stats.underInvestigation,
    stats.pendingLegalApproval,
    stats.approved,
    stats.served,
    stats.completedIncidents,
  ];

  const caseData = rawData.map((val) => parseFloat(calculatePercentage(val)));

  // Pleasant color palette for charts
  const backgroundColors = [
    '#FF6F61', // New - Coral
    '#FFD166', // Pending - Yellow
    '#06D6A0', // Under Investigation - Teal
    '#8338EC', // Pending Legal Approval - Purple
    '#118AB2', // Approved - Blue
    '#EF476F', // Served - Pink
    '#073B4C', // Case Closed - Dark Teal
  ];

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false, // Allows custom height
    plugins: {
      legend: {
        position: 'top',
        labels: {
          font: { size: 12, family: 'Inter, Arial, sans-serif' }, // Adjust legend font size here
          color: '#2D3748',
        },
      },
      title: {
        display: true,
        font: { size: 16, family: 'Inter, Arial, sans-serif' }, // Adjust title font size here
        color: '#2D3748',
        padding: 10,
      },
      tooltip: {
        backgroundColor: 'rgba(45, 55, 72, 0.8)',
        titleFont: { family: 'Inter, Arial, sans-serif' },
        bodyFont: { family: 'Inter, Arial, sans-serif' },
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
        color: '#2D3748',
        font: { size: 11, family: 'Inter, Arial, sans-serif' }, // Adjust datalabel font size here
        formatter: (value) => (value > 5 ? `${value}%` : ''), // Show labels only for significant values
        display: true,
        anchor: 'center', // Adjusted for Pie chart
        align: 'center',
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        title: {
          display: true,
          text: 'Percentage (%)',
          font: { size: 12, family: 'Inter, Arial, sans-serif' }, // Adjust y-axis title font size
          color: '#2D3748',
        },
        ticks: {
          font: { size: 10, family: 'Inter, Arial, sans-serif' }, // Adjust y-axis tick font size
          color: '#2D3748',
        },
        grid: { color: 'rgba(0, 0, 0, 0.05)' },
      },
      x: {
        title: {
          display: true,
          text: 'Status',
          font: { size: 12, family: 'Inter, Arial, sans-serif' }, // Adjust x-axis title font size
          color: '#2D3748',
        },
        ticks: {
          font: { size: 10, family: 'Inter, Arial, sans-serif' }, // Adjust x-axis tick font size
          color: '#2D3748',
          autoSkip: false,
          maxRotation: 45,
          minRotation: 45,
        },
        grid: { display: false },
      },
    },
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        'New Incidents': stats.newIncidents,
        'Pending': stats.pendingIncidents,
        'Under Investigation': stats.underInvestigation,
        'Pending Legal Approval': stats.pendingLegalApproval,
        'Approved': stats.approved,
        'Served': stats.served,
        'Case Closed': stats.completedIncidents,
        'Total Incidents': stats.totalIncidents,
      },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Case Stats');
    XLSX.writeFile(wb, 'case_statistics.xlsx');
  };

  const handleExportPDF = async () => {
    const canvas = await html2canvas(chartRef.current, { scale: 2 });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('landscape'); // Use landscape mode for wider content
    const width = pdf.internal.pageSize.getWidth();
    const height = (canvas.height * width) / canvas.width;
    pdf.addImage(imgData, 'PNG', 0, 10, width, height);
    pdf.save('case_statistics.pdf');
  };

  if (loading) return (
    <div style={{ textAlign: 'center', marginTop: '20px', fontFamily: 'Inter, Arial, sans-serif', color: '#2D3748' }}>
      Loading...
    </div>
  );

  return (
    <div style={{
      height: '100vh', // Full viewport height to prevent page scrolling
      overflow: 'hidden', // Disable page scrolling
      padding: '20px',
      backgroundColor: '#F7FAFC', // Light gray-blue background
      fontFamily: 'Inter, Arial, sans-serif',
      color: '#2D3748',
    }}>
      <header style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '20px',
      }}>
        <h2 style={{ fontSize: '1.8rem', margin: 0, fontWeight: 600 }}>Case Analytics Dashboard</h2>
        <button
          onClick={() => {
            localStorage.removeItem('token');
            navigate('/');
            toast.info('Logged out');
          }}
          style={{
            padding: '8px 16px',
            background: '#2B6CB0', // Blue accent
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '1rem',
            cursor: 'pointer',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
            transition: 'background 0.2s',
          }}
          onMouseOver={(e) => (e.target.style.background = '#2C5282')}
          onMouseOut={(e) => (e.target.style.background = '#2B6CB0')}
        >
          Logout
        </button>
      </header>

      <div style={{
        margin: '20px 0',
        display: 'flex',
        gap: '15px',
        flexWrap: 'wrap',
        alignItems: 'center',
      }}>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{
            padding: '8px 12px',
            fontSize: '1rem',
            borderRadius: '6px',
            border: '1px solid #E2E8F0',
            background: '#fff',
            color: '#2D3748',
            cursor: 'pointer',
          }}
        >
          <option value="all">All Time</option>
          <option value="daily">Today</option>
          <option value="weekly">This Week</option>
          <option value="monthly">This Month</option>
          <option value="yearly">This Year</option>
        </select>
        <button
          onClick={handleExportExcel}
          style={{
            padding: '8px 16px',
            fontSize: '1rem',
            background: '#38A169', // Green accent
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
            transition: 'background 0.2s',
          }}
          onMouseOver={(e) => (e.target.style.background = '#2F855A')}
          onMouseOut={(e) => (e.target.style.background = '#38A169')}
        >
          Export to Excel
        </button>
        <button
          onClick={handleExportPDF}
          style={{
            padding: '8px 16px',
            fontSize: '1rem',
            background: '#38A169', // Green accent
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
            transition: 'background 0.2s',
          }}
          onMouseOver={(e) => (e.target.style.background = '#2F855A')}
          onMouseOut={(e) => (e.target.style.background = '#38A169')}
        >
          Export to PDF
        </button>
      </div>

      <div ref={chartRef}>
        <h3 style={{ fontSize: '1.5rem', margin: '20px 0', fontWeight: 500 }}>
          Total Incidents: {stats.totalIncidents}
        </h3>

        {/* Scrollable Chart Container */}
        <div style={{
          overflowX: 'auto', // Enable horizontal scrolling for charts
          overflowY: 'hidden', // Prevent vertical scrolling
          maxWidth: '100%', // Fit within viewport
          paddingBottom: '10px', // Space for scrollbar
        }}>
          {/* Single Frame for Charts */}
          <div style={{
            background: '#fff',
            borderRadius: '12px',
            padding: '20px',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
            border: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'space-between', // Fully justify charts to opposite sides
            gap: '20px', // Space between charts
            flexWrap: 'nowrap', // Prevent wrapping
            minWidth: '1250px', // Enough width for both charts (800px + 400px + 50px padding/gap)
          }}>
            {/* BAR CHART */}
            <div style={{
              height: '300px', // Adjust this value to increase/decrease Bar chart height (e.g., 350px for larger, 250px for smaller)
              width: '800px', // Adjust this value to increase/decrease Bar chart width (e.g., 1000px for larger, 600px for smaller)
              flexShrink: 0, // Prevent chart from shrinking
            }}>
              <Bar
                data={{
                  labels,
                  datasets: [
                    {
                      label: 'Percentage of Total Incidents',
                      data: caseData,
                      backgroundColor: backgroundColors,
                      borderRadius: 4, // Rounded bars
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
            <div style={{
              height: '250px', // Adjust this value to increase/decrease Pie chart height (e.g., 300px for larger, 200px for smaller)
              width: '400px', // Adjust this value to increase/decrease Pie chart width (e.g., 500px for larger, 300px for smaller)
              flexShrink: 0, // Prevent chart from shrinking
            }}>
              <Pie
                data={{
                  labels,
                  datasets: [
                    {
                      data: caseData,
                      backgroundColor: backgroundColors,
                      borderWidth: 1,
                      borderColor: '#fff',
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
                    datalabels: {
                      ...chartOptions.plugins.datalabels,
                      anchor: 'center',
                      align: 'center',
                    },
                  },
                  scales: {},
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportGraph;