import React, { useState, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const API_URL = 'https://kanban-backend-sayj.onrender.com/api/tasks';

function App() {
  const [tasks, setTasks] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeColumn, setActiveColumn] = useState('todo');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  // 1. INITIAL LOAD: Fetch from Backend
  useEffect(() => {
    const fetchTasks = async () => {
      try {
        const res = await fetch(API_URL);
        const data = await res.json();
        setTasks(data);
      } catch (err) {
        console.error("Backend not running?", err);
      }
    };
    fetchTasks();
  }, []);

  // 2. GLOBAL TIMER SYNC: Updates the backend every 5 seconds (to save progress)
  useEffect(() => {
    const interval = setInterval(() => {
      setTasks(prevTasks => prevTasks.map(task => {
        if (task.status === 'progress') {
          const updatedTask = { ...task, timeElapsed: (task.timeElapsed || 0) + 1 };
          // Optional: You could sync to backend here, but for performance, 
          // we'll just update the local state and sync on drop.
          return updatedTask;
        }
        return task;
      }));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const openModal = (columnId) => {
    setActiveColumn(columnId);
    setIsModalOpen(true);
  };

  // 3. CREATE TASK (POST to Backend)
  const handleAddTask = async () => {
    if (!newTitle.trim()) return;
    const newTask = {
      title: newTitle,
      desc: newDesc || 'No description.',
      status: activeColumn,
      timeElapsed: 0
    };

    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newTask)
    });
    const savedTask = await res.json();
    setTasks([...tasks, savedTask]);
    
    setNewTitle('');
    setNewDesc('');
    setIsModalOpen(false);
  };

  // 4. DELETE TASK (DELETE from Backend)
  const deleteTask = async (e, id) => {
    e.stopPropagation();
    await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
    setTasks(tasks.filter(t => t.id !== id));
  };

  // 5. UPDATE TASK (PUT to Backend)
  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    
    const updatedTasks = Array.from(tasks);
    const taskIndex = updatedTasks.findIndex(t => t.id === draggableId);
    const movedTask = { ...updatedTasks[taskIndex] };
    
    movedTask.status = destination.droppableId;
    if (destination.droppableId === 'todo') movedTask.timeElapsed = 0;

    // Remove from old position, add to new
    updatedTasks.splice(taskIndex, 1);
    updatedTasks.splice(destination.index, 0, movedTask);
    setTasks(updatedTasks);

    // Sync the change to the JSON file
    await fetch(`${API_URL}/${draggableId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(movedTask)
    });
  };

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs > 0 ? hrs + 'h ' : ''}${mins}m ${secs}s`;
  };

  return (
    <div style={{ backgroundColor: '#050505', color: 'white', minHeight: '100vh', fontFamily: 'sans-serif', margin: '0' }}>
      <nav style={{ display: 'flex', justifyContent: 'center', padding: '20px', background: 'rgba(255,255,255,0.02)', backdropFilter: 'blur(15px)', borderBottom: '1px solid rgba(255,255,255,0.05)', position: 'sticky', top: 0, zIndex: 100 }}>
        <h1 style={{ fontSize: '1.1rem', fontWeight: '300', letterSpacing: '5px', textTransform: 'uppercase' }}>Kanban Box</h1>
      </nav>

      {isModalOpen && (
        <div onClick={() => setIsModalOpen(false)} style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: 'rgba(255, 255, 255, 0.05)', padding: '40px', borderRadius: '28px', border: '1px solid rgba(255, 255, 255, 0.1)', width: '90%', maxWidth: '450px' }}>
            <h2 style={{ marginBottom: '25px', fontWeight: '400' }}>New Task</h2>
            <input autoFocus placeholder="Title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} style={{ width: '100%', padding: '15px', marginBottom: '15px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '14px', color: 'white', outline: 'none', boxSizing: 'border-box' }} />
            <textarea placeholder="Description" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} style={{ width: '100%', padding: '15px', marginBottom: '25px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '14px', color: 'white', outline: 'none', height: '100px', resize: 'none', boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', gap: '15px' }}>
              <button onClick={handleAddTask} style={{ flex: 2, padding: '16px', borderRadius: '14px', background: '#fff', color: '#000', fontWeight: 'bold', border: 'none', cursor: 'pointer' }}>Create</button>
              <button onClick={() => setIsModalOpen(false)} style={{ flex: 1, padding: '16px', borderRadius: '14px', background: 'transparent', color: '#888', border: '1px solid #333', cursor: 'pointer' }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <DragDropContext onDragEnd={onDragEnd}>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '50px 20px', gap: '30px', flexWrap: 'wrap' }}>
          <Column id="todo" title="To Do" color="#A020F0" tasks={tasks.filter(t => t.status === 'todo')} onAdd={() => openModal('todo')} onDelete={deleteTask} formatTime={formatTime} />
          <Column id="progress" title="In Progress" color="#00E5EE" tasks={tasks.filter(t => t.status === 'progress')} onAdd={() => openModal('progress')} onDelete={deleteTask} formatTime={formatTime} isProgress />
          <Column id="done" title="Done" color="#FF0000" tasks={tasks.filter(t => t.status === 'done')} onAdd={() => openModal('done')} onDelete={deleteTask} formatTime={formatTime} />
        </div>
      </DragDropContext>
    </div>
  );
}

function Column({ id, title, color, tasks, onAdd, onDelete, formatTime, isProgress }) {
  return (
    <div style={{ background: 'rgba(255,255,255,0.01)', width: '360px', borderRadius: '24px', padding: '24px', minHeight: '75vh', border: `1px solid ${color}22`, borderTop: `4px solid ${color}`, display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
        <h3 style={{ margin: 0, fontSize: '0.8rem', color: color, letterSpacing: '2.5px', textTransform: 'uppercase' }}>{title}</h3>
        <button onClick={onAdd} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: 'white', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer' }}>+</button>
      </div>
      <Droppable droppableId={id}>
        {(provided) => (
          <div {...provided.droppableProps} ref={provided.innerRef} style={{ flexGrow: 1, minHeight: '500px' }}>
            {tasks.map((task, index) => (
              <Draggable key={task.id} draggableId={task.id} index={index}>
                {(provided, snapshot) => (
                  <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}
                    style={{ 
                      background: 'rgba(255,255,255,0.03)', padding: '22px', borderRadius: '18px', marginBottom: '16px', 
                      border: '1px solid rgba(255,255,255,0.06)', borderLeft: `5px solid ${color}`, position: 'relative', 
                      transition: 'transform 0.2s cubic-bezier(0.2, 0, 0, 1), box-shadow 0.2s ease',
                      transform: snapshot.isDragging ? 'scale(1.05)' : 'scale(1)',
                      boxShadow: snapshot.isDragging ? `0 15px 40px ${color}33` : 'none',
                      ...provided.draggableProps.style 
                    }}
                  >
                    <button onClick={(e) => onDelete(e, task.id)} style={{ position: 'absolute', right: '14px', top: '14px', background: 'none', border: 'none', color: '#444', cursor: 'pointer' }}>✕</button>
                    <h4 style={{ margin: '0 0 10px 0', fontSize: '1rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingRight: '22px' }}>{task.title}</h4>
                    <p style={{ margin: '0 0 15px 0', fontSize: '0.85rem', color: '#777', display: '-webkit-box', WebkitLineClamp: '3', WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{task.desc}</p>
                    {(task.timeElapsed > 0 || isProgress) && (
                      <div style={{ fontSize: '0.75rem', color: isProgress ? color : '#555', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: isProgress ? color : '#555', display: 'inline-block' }}></span>
                        {formatTime(task.timeElapsed || 0)}
                      </div>
                    )}
                  </div>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </div>
  );
}

export default App;