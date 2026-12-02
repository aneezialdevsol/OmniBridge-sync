import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getMemoryAuthToken } from '../services/api.js';
import { meetingService } from '../services/meetingService.js';
import { notificationService } from '../services/notificationService.js';
import { useAuth } from './AuthContext.jsx';

const MeetingContext = createContext(null);

export function MeetingProvider({ children }) {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const eventListenersRef = useRef(new Set());

  const subscribeWsEvents = useCallback((listener) => {
    eventListenersRef.current.add(listener);
    return () => {
      eventListenersRef.current.delete(listener);
    };
  }, []);

  const sendWsMessage = useCallback((payload) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const refreshWorkspace = useCallback(async () => {
    if (!user) return;
    setIsLoadingWorkspace(true);
    try {
      const [projList, mtgList, notifList] = await Promise.all([
        meetingService.getProjects(),
        meetingService.getMeetings(),
        notificationService.list(),
      ]);
      setProjects(projList);
      setMeetings(mtgList);
      setNotifications(notifList);
    } finally {
      setIsLoadingWorkspace(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setProjects([]);
      setMeetings([]);
      setNotifications([]);
      setIsRealtimeConnected(false);
      return;
    }
    refreshWorkspace().catch(() => {});
  }, [user, refreshWorkspace]);

  // Persistent WebSocket signaling and real-time intelligence hub
  useEffect(() => {
    if (!user) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const token = getMemoryAuthToken();
      const wsUrl = token
        ? `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`
        : `${protocol}//${window.location.host}/ws`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!cancelled) {
          setIsRealtimeConnected(true);
          refreshWorkspace().catch(() => {});
        }
      };

      ws.onclose = () => {
        if (!cancelled) {
          setIsRealtimeConnected(false);
          reconnectTimerRef.current = window.setTimeout(connect, 2500);
        }
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'notification:new' && payload.notification) {
            setNotifications((prev) =>
              prev.some((n) => n.id === payload.notification.id)
                ? prev
                : [payload.notification, ...prev],
            );
          } else if (payload.type === 'meeting:updated' && payload.meeting) {
            setMeetings((prev) =>
              prev.map((m) => (m.id === payload.meeting.id ? payload.meeting : m)),
            );
          } else if (payload.type === 'meeting:ended' && payload.meeting) {
            setMeetings((prev) =>
              prev.map((m) => (m.id === payload.meeting.id ? payload.meeting : m)),
            );
          }

          for (const listener of eventListenersRef.current) {
            listener(payload);
          }
        } catch {
          // Ignore malformed frame
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [user, refreshWorkspace]);

  const createProject = useCallback(async (payload) => {
    const project = await meetingService.createProject(payload);
    setProjects((prev) => [project, ...prev]);
    return project;
  }, []);

  const createMeeting = useCallback(async (payload) => {
    const meeting = await meetingService.createMeeting(payload);
    setMeetings((prev) => [meeting, ...prev]);
    return meeting;
  }, []);

  const markNotificationRead = useCallback(async (notificationId) => {
    const updated = await notificationService.markRead(notificationId);
    setNotifications((prev) => prev.map((n) => (n.id === notificationId ? updated : n)));
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await notificationService.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, []);

  const dashboardStats = useMemo(() => {
    const totalProjects = projects.length;
    const totalMeetings = meetings.length;
    const upcomingMeetings = meetings.filter(
      (m) => m.status === 'Scheduled' || m.status === 'Live',
    ).length;
    const completedMeetings = meetings.filter((m) => m.status === 'Completed').length;
    return {
      totalProjects,
      totalMeetings,
      upcomingMeetings,
      completedMeetings,
    };
  }, [projects, meetings]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  return (
    <MeetingContext.Provider
      value={{
        projects,
        meetings,
        notifications,
        isLoadingWorkspace,
        isRealtimeConnected,
        dashboardStats,
        unreadNotificationCount,
        refreshWorkspace,
        createProject,
        createMeeting,
        markNotificationRead,
        markAllNotificationsRead,
        subscribeWsEvents,
        sendWsMessage,
      }}
    >
      {children}
    </MeetingContext.Provider>
  );
}

export function useMeeting() {
  const ctx = useContext(MeetingContext);
  if (!ctx) throw new Error('useMeeting must be used inside MeetingProvider');
  return ctx;
}
