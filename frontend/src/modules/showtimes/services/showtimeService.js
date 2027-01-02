import api from "../../../services/api";
import { cleanParams, createShowtimeApiClient } from "./showtimeApiClient";

const client = createShowtimeApiClient(api);

export { cleanParams, createShowtimeApiClient };

export const fetchShowtimes = (params = {}, options = {}) => client.fetchShowtimes(params, options);
export const fetchShowtimeStats = (options = {}) => client.fetchShowtimeStats(options);
export const createShowtime = (payload) => client.createShowtime(payload);
export const bulkCreateShowtimes = (payload) => client.bulkCreateShowtimes(payload);
export const updateShowtime = (id, payload) => client.updateShowtime(id, payload);
export const completeShowtime = (id) => client.completeShowtime(id);
export const syncCompletedShowtimes = () => client.syncCompletedShowtimes();
export const cancelShowtime = (id) => client.cancelShowtime(id);
export const fetchMovies = (options = {}) => client.fetchMovies(options);
export const fetchHalls = (options = {}) => client.fetchHalls(options);
