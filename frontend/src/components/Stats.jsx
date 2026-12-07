'use client'

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  Cell,
} from 'recharts';
import { api } from '@/api';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export const Stats = () => {
  const [data, setData] = useState({
    highest_rated: [],
    lowest_rated: [],
    highest_interacted: [],
    lowest_interacted: [],
    top_3_departments: [],
    least_3_departments: [],
    exam_wise_dept_avg_mark: [],
  });
  const [loading, setLoading] = useState(true);

  const jwt = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('jwt') || 'null') : null;

  useEffect(() => {
    if (!jwt) {
      console.error("JWT not found");
      setLoading(false);
      return;
    }

    fetch(`${api}dashboard/top-stats`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${jwt}`,
      },
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Error: ${response.status}`);
        }
        return response.json();
      })
      .then((fetchedData) => {
        setData({
          highest_rated: fetchedData.highest_rated || [],
          lowest_rated: fetchedData.lowest_rated || [],
          highest_interacted: fetchedData.highest_interacted || [],
          lowest_interacted: fetchedData.lowest_interacted || [],
          top_3_departments: fetchedData.top_3_departments || [],
          least_3_departments: fetchedData.least_3_departments || [],
          exam_wise_dept_avg_mark: fetchedData.exam_wise_dept_avg_mark || [],
        });
        setLoading(false);
      })
      .catch((error) => {
        console.error("Failed to fetch data:", error);
        setLoading(false);
      });
  }, [jwt]);

  const colorScale = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8'].map(color => `${color}aa`);

  const renderBarChart = (data, dataKey, valueKey, color, mv) => (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 5, right: 25, left: 15, bottom: 5 }}
      >
        <XAxis type="number" domain={[0, mv]} />
        <YAxis 
          type="category" 
          dataKey={dataKey}
          width={80}
          tickFormatter={(value) =>
            value.length > 15 ? `${value.substring(0, 15)}...` : value
          }
        />
        <Tooltip 
          formatter={(value) => (value != null ? value : 'N/A')}
          labelFormatter={(value) => {
            const item = data.find(item => item[dataKey] === value);
            return item ? `${item.staff?.name || 'Unknown'} - 
              ${item.klass?.department || 'Unknown'} - 
              ${item.klass?.section || 'Unknown'}` : 'Unknown';
          }}
          contentStyle={{ backgroundColor: '#fff', color: 'black', border: 'none', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)' }}
        />
        <Bar dataKey={valueKey} fill={color} radius={[0, 4, 4, 0]}>
          {data.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill={colorScale[index % colorScale.length]}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-indigo-950 min-h-screen">
      <motion.h1 
        className="text-4xl font-bold mb-8 text-center text-blue-800 dark:text-blue-200"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        Academic Performance Dashboard
      </motion.h1>

      <Tabs defaultValue="ratings" className="mb-6">
        <TabsList className="grid max-w-xl mx-auto bg-blue-200 dark:bg-blue-900 rounded-lg p-1 grid-cols-3">
          <TabsTrigger value="ratings" className="data-[state=active]:bg-white dark:data-[state=active]:bg-blue-800">Ratings</TabsTrigger>
          <TabsTrigger value="interactions" className="data-[state=active]:bg-white dark:data-[state=active]:bg-blue-800">Interactions</TabsTrigger>
          <TabsTrigger value="departments" className="data-[state=active]:bg-white dark:data-[state=active]:bg-blue-800">Departments</TabsTrigger>
        </TabsList>
        <TabsContent value="ratings">
          <motion.div 
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <Card className="dark:bg-gray-800 dark:text-white shadow-lg hover:shadow-xl transition-shadow duration-300">
              <CardHeader>
                <CardTitle>Top Rated Teachers in Class</CardTitle>
                <CardDescription>Highest rated subjects across departments</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {renderBarChart(data.highest_rated, 'code', 'avg_rating', '#4ECDC4', 5)}
              </CardContent>
            </Card>
            <Card className="dark:bg-gray-800 dark:text-white shadow-lg hover:shadow-xl transition-shadow duration-300">
              <CardHeader>
                <CardTitle>Lowest Rated Teachers in Class</CardTitle>
                <CardDescription>Lowest rated subjects across departments</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {renderBarChart(data.lowest_rated, 'code', 'avg_rating', '#FF6B6B', 5)}
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>
        <TabsContent value="interactions">
          <motion.div 
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <Card className="dark:bg-gray-800 dark:text-white shadow-lg hover:shadow-xl transition-shadow duration-300">
              <CardHeader>
                <CardTitle>Most Interacted Teachers in Class</CardTitle>
                <CardDescription>Subjects with highest interaction across departments</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {renderBarChart(data.highest_interacted, 'code', 'avg_interaction', '#45B7D1', 100)}
              </CardContent>
            </Card>
            <Card className="dark:bg-gray-800 dark:text-white shadow-lg hover:shadow-xl transition-shadow duration-300">
              <CardHeader>
                <CardTitle>Least Interacted Teachers in Class</CardTitle>
                <CardDescription>Subjects with lowest interaction across departments</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {renderBarChart(data.lowest_interacted, 'code', 'avg_interaction', '#FFA07A', 100)}
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>
        <TabsContent value="departments">
          <motion.div 
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <Card className="dark:bg-gray-800 dark:text-white shadow-lg hover:shadow-xl transition-shadow duration-300">
              <CardHeader>
                <CardTitle>Top 3 Departments</CardTitle>
                <CardDescription>Departments with highest average marks</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart
                    data={data.top_3_departments}
                    layout="vertical"
                    margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                  >
                    <XAxis type="number" domain={[0, 100]} />
                    <YAxis dataKey="department" type="category" />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#fff', color: 'black', border: 'none', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)' }}
                      formatter={(value) => (value != null ? value : 'N/A')}
                    />
                    <Bar dataKey="avg_marks" fill="#4ECDC4" radius={[0, 4, 4, 0]}>
                      {data.top_3_departments.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={colorScale[index % colorScale.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card className="dark:bg-gray-800 dark:text-white shadow-lg hover:shadow-xl transition-shadow duration-300">
              <CardHeader>
                <CardTitle>Bottom 3 Departments</CardTitle>
                <CardDescription>Departments with lowest average marks</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart
                    data = {data.least_3_departments}
                    layout="vertical"
                    margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                  >
                    <XAxis type="number" domain={[0, 100]} />
                    <YAxis dataKey="department" type="category" />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#fff', color: 'black', border: 'none', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)' }}
                      formatter={(value) => (value != null ? value : 'N/A')}
                    />
                    <Bar dataKey="avg_marks" fill="#FF6B6B" radius={[0, 4, 4, 0]}>
                      {data.least_3_departments.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={colorScale[index % colorScale.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>
      </Tabs>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <Card className="dark:bg-gray-800 dark:text-white shadow-lg hover:shadow-xl transition-shadow duration-300">
          <CardHeader>
            <CardTitle>Exam-Wise Department Average Marks</CardTitle>
            <CardDescription>CAT1, CAT2, and CAT3 average marks by department</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={400}>
              <LineChart
                data={data.exam_wise_dept_avg_mark}
                margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
              >
                <XAxis dataKey="department" stroke="#888" />
                <YAxis stroke="#888" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#333', border: 'none', color: 'white', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)' }}
                  formatter={(value) => (value != null ? value : 'N/A')}
                />
                <Legend />
                <Line type="monotone" dataKey="avg_cat1_marks" stroke="#FF6B6B" activeDot={{ r: 8 }} strokeWidth={2} />
                <Line type="monotone" dataKey="avg_cat2_marks" stroke="#4ECDC4" activeDot={{ r: 8 }} strokeWidth={2} />
                <Line type="monotone" dataKey="avg_cat3_marks" stroke="#45B7D1" activeDot={{ r: 8 }} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

