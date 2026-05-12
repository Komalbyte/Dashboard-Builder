import { Server as SocketServer } from 'socket.io';
import { Server as HttpServer } from 'http';

// In-memory presence tracking
const rooms = new Map<string, Map<string, { userId: string; name: string; cursor: { x: number; y: number } }>>();

export function setupSocket(httpServer: HttpServer) {
  const io = new SocketServer(httpServer, {
    cors: { origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }
  });

  io.on('connection', (socket) => {
    console.log('Socket connected:', socket.id);

    socket.on('dashboard:join', ({ dashboardId, userId, name }) => {
      socket.join(dashboardId);
      if (!rooms.has(dashboardId)) rooms.set(dashboardId, new Map());
      rooms.get(dashboardId)!.set(socket.id, { userId, name, cursor: { x: 0, y: 0 } });
      // Broadcast presence to room
      const users = Array.from(rooms.get(dashboardId)!.values());
      io.to(dashboardId).emit('presence:broadcast', users);
      console.log(`User ${name} joined dashboard ${dashboardId}`);
    });

    socket.on('dashboard:leave', ({ dashboardId }) => {
      socket.leave(dashboardId);
      if (rooms.has(dashboardId)) {
        rooms.get(dashboardId)!.delete(socket.id);
        const users = Array.from(rooms.get(dashboardId)!.values());
        io.to(dashboardId).emit('presence:broadcast', users);
      }
    });

    socket.on('presence:update', ({ dashboardId, cursor, userId, name }) => {
      if (rooms.has(dashboardId) && rooms.get(dashboardId)!.has(socket.id)) {
        rooms.get(dashboardId)!.get(socket.id)!.cursor = cursor;
        const users = Array.from(rooms.get(dashboardId)!.values());
        socket.to(dashboardId).emit('presence:broadcast', users);
      }
    });

    socket.on('widget:update', ({ dashboardId, widgetId, changes, updatedBy }) => {
      socket.to(dashboardId).emit('widget:updated', { widgetId, changes, updatedBy });
    });

    socket.on('widget:create', ({ dashboardId, widget }) => {
      socket.to(dashboardId).emit('widget:created', { widget });
    });

    socket.on('widget:delete', ({ dashboardId, widgetId }) => {
      socket.to(dashboardId).emit('widget:deleted', { widgetId });
    });

    socket.on('layout:update', ({ dashboardId, layout, updatedBy }) => {
      socket.to(dashboardId).emit('layout:updated', { layout, updatedBy });
    });

    socket.on('disconnect', () => {
      // Clean up from all rooms
      rooms.forEach((members, dashboardId) => {
        if (members.has(socket.id)) {
          members.delete(socket.id);
          const users = Array.from(members.values());
          io.to(dashboardId).emit('presence:broadcast', users);
        }
      });
      console.log('Socket disconnected:', socket.id);
    });
  });

  return io;
}
