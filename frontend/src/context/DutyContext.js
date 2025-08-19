// src/context/DutyContext.js
import React, { createContext, useState, useEffect } from 'react';

export const DutyContext = createContext();

export const DutyProvider = ({ children }) => {
  const [onDutyList, setOnDutyList] = useState([]);
  const [dutyError, setDutyError] = useState('');

  useEffect(() => {
    console.log('Fetching on-duty list');
    const fetchOnDutyList = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/personnel/on-duty-list');
        if (!response.ok) throw new Error('Failed to fetch duty list');
        const data = await response.json();
        setOnDutyList(data.onDutyList || []);
        setDutyError('');
      } catch (err) {
        setDutyError('Error fetching duty list: ' + err.message);
      }
    };
    fetchOnDutyList();
  }, []);

  return (
    <DutyContext.Provider value={{ onDutyList, dutyError }}>
      {children}
    </DutyContext.Provider>
  );
};