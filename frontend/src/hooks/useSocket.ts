import { useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { addNotification } from "../features/notifications/notificationSlice";
import { baseApi } from "../services/baseApi";
import type { Task } from "../types/task.types";

export function useSocket() {
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector((state) => state.auth);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;

    const apiUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

    const socket = io(apiUrl, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    socket.on("task:updated", (task: Task) => {
      const statusLabel = task.status.replace("_", " ");
      dispatch(
        addNotification({
          message: `Task "${task.title}" was updated — status: ${statusLabel}`,
          type: "info",
        })
      );
      // Refresh task list so the UI reflects the update
      dispatch(baseApi.util.invalidateTags(["Task"]));
    });

    socket.on("connect_error", (_err: Error) => {
      // Graceful failure — socket auth requires non-HttpOnly token access
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated, dispatch]);

  return socketRef;
}
