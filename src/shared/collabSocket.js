import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

export function useBoardCollab({
  boardId,
  enabled = true,
  onRemoteItems,
  onCommentCreated,
  onCommentDeleted,
  onTeamUpdated,
}) {
  const socketRef = useRef(null);
  const lastCursorSentRef = useRef(0);

  const onRemoteItemsRef = useRef(onRemoteItems);
  const onCommentCreatedRef = useRef(onCommentCreated);
  const onCommentDeletedRef = useRef(onCommentDeleted);
  const onTeamUpdatedRef = useRef(onTeamUpdated);

  onRemoteItemsRef.current = onRemoteItems;
  onCommentCreatedRef.current = onCommentCreated;
  onCommentDeletedRef.current = onCommentDeleted;
  onTeamUpdatedRef.current = onTeamUpdated;

  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState([]);
  const [cursors, setCursors] = useState([]);
  const [collabError, setCollabError] = useState("");

  useEffect(() => {
    if (!enabled || !boardId) {
      setConnected(false);
      setPresence([]);
      setCursors([]);
      return undefined;
    }

    const socket = io("/", {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    const cursorMap = new Map();

    const joinBoard = () => {
      socket.emit("board:join", { boardId }, (ack) => {
        if (ack?.ok) {
          setCollabError("");
        } else if (ack?.error) {
          setCollabError(ack.error);
        }
      });
    };

    socket.on("connect", () => {
      setConnected(true);
      setCollabError("");
      joinBoard();
    });

    socket.on("disconnect", () => {
      setConnected(false);
      setPresence([]);
      cursorMap.clear();
      setCursors([]);
    });

    socket.on("connect_error", (err) => {
      setConnected(false);
      setCollabError(err?.message || "Live collaboration unavailable");
    });

    socket.on("board:presence", (payload) => {
      if (payload?.boardId === boardId) {
        setPresence(payload.users || []);
      }
    });

    socket.on("board:cursor", (payload) => {
      if (payload?.boardId !== boardId || payload.socketId === socket.id) {
        return;
      }
      cursorMap.set(payload.socketId, {
        ...payload,
        updatedAt: Date.now(),
      });
      setCursors(Array.from(cursorMap.values()));
    });

    socket.on("board:items", (payload) => {
      if (payload?.boardId !== boardId || payload.senderSocketId === socket.id) {
        return;
      }
      if (Array.isArray(payload.items)) {
        onRemoteItemsRef.current?.(payload.items);
      }
    });

    socket.on("comment:created", (payload) => {
      if (payload?.boardId === boardId && payload.comment) {
        onCommentCreatedRef.current?.(payload.comment);
      }
    });

    socket.on("comment:deleted", (payload) => {
      if (payload?.boardId === boardId && payload.commentId) {
        onCommentDeletedRef.current?.(payload.commentId);
      }
    });

    socket.on("board:team_updated", (payload) => {
      if (payload?.boardId === boardId) {
        onTeamUpdatedRef.current?.();
      }
    });

    const pruneTimer = setInterval(() => {
      const cutoff = Date.now() - 8000;
      let changed = false;
      for (const [key, value] of cursorMap.entries()) {
        if (value.updatedAt < cutoff) {
          cursorMap.delete(key);
          changed = true;
        }
      }
      if (changed) {
        setCursors(Array.from(cursorMap.values()));
      }
    }, 3000);

    return () => {
      clearInterval(pruneTimer);
      socket.emit("board:leave", { boardId });
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
      setPresence([]);
      setCursors([]);
    };
  }, [boardId, enabled]);

  const emitItems = useCallback(
    (items) => {
      const socket = socketRef.current;
      if (!socket || !socket.connected || !boardId) {
        return;
      }
      socket.emit("board:items", { boardId, items }, (ack) => {
        if (ack && !ack.ok && ack.error) {
          setCollabError(ack.error);
        }
      });
    },
    [boardId],
  );

  const emitCursor = useCallback(
    (x, y) => {
      const socket = socketRef.current;
      if (!socket || !socket.connected || !boardId) {
        return;
      }
      const now = Date.now();
      if (now - lastCursorSentRef.current < 50) {
        return;
      }
      lastCursorSentRef.current = now;
      socket.emit("board:cursor", {
        boardId,
        x: Math.round(x),
        y: Math.round(y),
      });
    },
    [boardId],
  );

  return {
    connected,
    presence,
    cursors,
    collabError,
    emitItems,
    emitCursor,
  };
}
