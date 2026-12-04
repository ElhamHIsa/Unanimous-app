import { HttpError } from '../errors.ts';
import type { Room } from '../rooms/room.ts';
import { db } from './database.ts';

export async function insertRoom(room: Room): Promise<boolean> {
  const result = await db.query(
    'INSERT INTO rooms (id, code, state) VALUES ($1, $2, $3) ON CONFLICT (code) DO NOTHING',
    [room.id, room.code, room],
  );
  return result.rowCount === 1;
}

export async function findRoom(id: string): Promise<Room> {
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) throw new HttpError(404, 'Room not found');
  const { rows } = await db.query<{ state: Room }>('SELECT state FROM rooms WHERE id = $1', [id]);
  if (!rows[0]) throw new HttpError(404, 'Room not found');
  return rows[0].state;
}

export async function updateRoom(key: 'code' | 'id', value: string, change: (room: Room) => void): Promise<Room> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const column = key === 'code' ? 'code' : 'id::text';
    const { rows } = await client.query<{ state: Room }>(
      `SELECT state FROM rooms WHERE ${column} = $1 FOR UPDATE`, [value],
    );
    if (!rows[0]) throw new HttpError(404, 'Room not found');

    const room = rows[0].state;
    change(room);
    await client.query('UPDATE rooms SET state = $1 WHERE id = $2', [room, room.id]);
    await client.query('COMMIT');
    return room;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
