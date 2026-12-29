import api from "../../../services/api";
import { createMovieService } from "./movieApiClient";

const movieService = createMovieService(api);

export const {
    getMovies,
    getMovieById,
    createMovie,
    updateMovie,
    deactivateMovie
} = movieService;

export default movieService;