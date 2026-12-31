import api from "../../../services/api";
import {
    createCinemaApiClient,
    extractApiError
} from "./cinemaApiClient";

const client = createCinemaApiClient(api);

export { extractApiError };

export const getCinemas = client.getCinemas;
export const getCinemaById = client.getCinemaById;
export const createCinema = client.createCinema;
export const updateCinema = client.updateCinema;
export const deactivateCinema = client.deactivateCinema;
export const getHalls = client.getHalls;
export const getHallsByCinema = client.getHallsByCinema;
export const createHall = client.createHall;
export const updateHall = client.updateHall;
export const deactivateHall = client.deactivateHall;
