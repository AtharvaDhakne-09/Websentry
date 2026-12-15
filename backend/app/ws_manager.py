from collections import defaultdict
from fastapi import WebSocket


class ConnectionManager:
    """Manages WebSocket connections per scan_id and global event subscribers."""

    def __init__(self) -> None:
        self.scan_connections: dict[str, list[WebSocket]] = defaultdict(list)
        self.global_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket, scan_id: str | None = None) -> None:
        await websocket.accept()
        if scan_id:
            self.scan_connections[scan_id].append(websocket)
        else:
            self.global_connections.append(websocket)

    def disconnect(self, websocket: WebSocket, scan_id: str | None = None) -> None:
        if scan_id and websocket in self.scan_connections[scan_id]:
            self.scan_connections[scan_id].remove(websocket)
        elif websocket in self.global_connections:
            self.global_connections.remove(websocket)

    async def broadcast(self, scan_id: str | None, event: dict) -> None:
        targets = list(self.global_connections)
        if scan_id:
            targets.extend(self.scan_connections.get(scan_id, []))

        stale: list[tuple[str | None, WebSocket]] = []
        for ws in targets:
            try:
                await ws.send_json(event)
            except Exception:
                stale.append((scan_id if ws in self.scan_connections.get(scan_id or "", []) else None, ws))

        for sid, ws in stale:
            self.disconnect(ws, sid)


ws_manager = ConnectionManager()
