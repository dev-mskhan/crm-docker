import { Socket } from "socket.io";
import TaskService from "../modules/task/task.service.js";

export const registerTaskEvents = (socket: Socket): void => {
  socket.on(
    "task:status_update",
    async (payload: { taskId: string; status: string }) => {
      try {
        const tenantId = socket.data.user?.tenantId;
        if (!tenantId) {
          return;
        }

        const task = await TaskService.changeTaskStatus(
          payload.taskId,
          payload.status as any,
          tenantId,
        );
        socket.nsp.server.to(tenantId).emit("task:updated", task);
      } catch {
        // swallow errors for socket events
      }
    },
  );
};
