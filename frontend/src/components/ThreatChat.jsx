'use client'

import React, { useState, useEffect } from 'react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function ThreatChat() {
  const [threats, setThreats] = useState([])
  const [selectedThreat, setSelectedThreat] = useState(null)
  const [replies, setReplies] = useState([])
  const [newReply, setNewReply] = useState('')
  const [activeTab, setActiveTab] = useState('personal')

  useEffect(() => {
    fetchThreats(activeTab)
  }, [activeTab])

  const fetchThreats = async (type) => {
    const jwt = localStorage.getItem('jwt')
    try {
      const response = await fetch(`/student/doubt/3/${type}/`, {
        headers: {
          'Authorization': `Bearer ${jwt}`
        }
      })
      const data = await response.json()
      setThreats(data)
    } catch (error) {
      console.error('Error fetching threats:', error)
    }
  }

  const fetchReplies = async (threatId) => {
    const jwt = localStorage.getItem('jwt')
    try {
      const response = await fetch(`/student/doubt/${threatId}/replies/`, {
        headers: {
          'Authorization': `Bearer ${jwt}`
        }
      })
      const data = await response.json()
      setReplies(data)
    } catch (error) {
      console.error('Error fetching replies:', error)
    }
  }

  const handleThreatClick = (threat) => {
    setSelectedThreat(threat)
    fetchReplies(threat.id)
  }

  const handleSendReply = async () => {
    if (!newReply.trim()) return

    const jwt = localStorage.getItem('jwt')
    try {
      const response = await fetch(`/student/answer/${selectedThreat.id}/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${jwt}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ content: newReply })
      })
      if (response.ok) {
        setNewReply('')
        fetchReplies(selectedThreat.id)
      }
    } catch (error) {
      console.error('Error sending reply:', error)
    }
  }

  return (
    <div className="container mx-auto p-4">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="personal">Personal Threats</TabsTrigger>
          <TabsTrigger value="common">Common Threats</TabsTrigger>
        </TabsList>
        <TabsContent value="personal" className="mt-4">
          <h2 className="text-2xl font-bold mb-4">Personal Threats</h2>
          <ThreatList threats={threats} onThreatClick={handleThreatClick} />
        </TabsContent>
        <TabsContent value="common" className="mt-4">
          <h2 className="text-2xl font-bold mb-4">Common Threats</h2>
          <ThreatList threats={threats} onThreatClick={handleThreatClick} />
        </TabsContent>
      </Tabs>

      {selectedThreat && (
        <div className="mt-8">
          <h3 className="text-xl font-semibold mb-4">Selected Threat: {selectedThreat.question}</h3>
          <div className="bg-gray-100 p-4 rounded-lg mb-4 h-fit overflow-y-auto">
            {replies.map((reply) => (
              <div key={reply.id} className="mb-4 p-2 bg-white rounded-lg shadow">
                <p className="font-semibold">
                  {reply.student_author ? reply.student_author.name : reply.staff_author.name}:
                </p>
                <p>{reply.content}</p>
                <p className="text-xs text-gray-500">{new Date(reply.created_at).toLocaleString()}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              type="text"
              value={newReply}
              onChange={(e) => setNewReply(e.target.value)}
              placeholder="Type your reply..."
              className="flex-grow"
            />
            <Button onClick={handleSendReply}>Send</Button>
          </div>
        </div>
      )}
    </div>
  )
}

function ThreatList({ threats, onThreatClick }) {
  return (
    <div className="space-y-2">
      {threats.map((threat) => (
        <div
          key={threat.id}
          className="p-2 bg-gray-100 rounded cursor-pointer hover:bg-gray-200"
          onClick={() => onThreatClick(threat)}
        >
          <p className="font-semibold">{threat.question}</p>
          <p className="text-sm text-gray-600">
            By: {threat.student.name} - {new Date(threat.created_at).toLocaleString()}
          </p>
        </div>
      ))}
    </div>
  )
}

