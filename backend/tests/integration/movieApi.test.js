const crypto = require("crypto");
const request = require("supertest");
const app = require("../../app");
const Movie = require("../../models/Movie");

const base64UrlEncode = (value) =>
    Buffer.from(JSON.stringify(value))
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");

const createTestToken = (payload) => {
    const secret = process.env.JWT_SECRET || "cinego-dev-secret";
    const header = base64UrlEncode({ alg: "HS256", typ: "JWT" });
    const body = base64UrlEncode({
        ...payload,
        exp: Math.floor(Date.now() / 1000) + 3600
    });
    const signature = crypto
        .createHmac("sha256", secret)
        .update(`${header}.${body}`)
        .digest("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
    return `${header}.${body}.${signature}`;
};

describe("Movie API Tests", () => {
    let expect;
    const originals = {};
    const adminToken = createTestToken({ id: "675f00000000000000000001", role: "admin" });
    const customerToken = createTestToken({ id: "675f00000000000000000002", role: "customer" });

    before(async () => {
        ({ expect } = await import("chai"));
        originals.find = Movie.find;
        originals.findById = Movie.findById;
        originals.create = Movie.create;
        originals.findByIdAndUpdate = Movie.findByIdAndUpdate;
    });

    afterEach(() => {
        Movie.find = originals.find;
        Movie.findById = originals.findById;
        Movie.create = originals.create;
        Movie.findByIdAndUpdate = originals.findByIdAndUpdate;
    });

    it("lists active movies and supports search and filters", async () => {
        let capturedFilter = null;
        const sampleMovies = [
            {
                _id: "675f10000000000000000101",
                title: "Colombo Nights",
                genre: ["Thriller"],
                duration: 128,
                language: "Sinhala",
                status: "now_showing"
            }
        ];

        Movie.find = (filter) => {
            capturedFilter = filter;
            return {
                sort: async () => sampleMovies
            };
        };

        const res = await request(app)
            .get("/api/movies?search=Colombo&genre=Thriller&status=now_showing");

        expect(res.status).to.equal(200);
        expect(res.body.success).to.equal(true);
        expect(res.body.data).to.have.lengthOf(1);
        expect(capturedFilter.status).to.equal("now_showing");
        expect(capturedFilter).to.have.property("$or");
    });

    it("returns movie details for a valid movie ID", async () => {
        const movieId = "675f10000000000000000101";
        Movie.findById = async () => ({
            _id: movieId,
            title: "Colombo Nights",
            description: "A gripping midnight thriller set in Colombo.",
            genre: ["Thriller", "Crime"],
            duration: 128,
            language: "Sinhala",
            status: "now_showing"
        });

        const res = await request(app).get(`/api/movies/${movieId}`);

        expect(res.status).to.equal(200);
        expect(res.body.success).to.equal(true);
        expect(res.body.data._id).to.equal(movieId);
        expect(res.body.data.title).to.equal("Colombo Nights");
    });

    it("returns 400 for invalid movie ID on detail lookup", async () => {
        const res = await request(app).get("/api/movies/not-a-valid-id");
        expect(res.status).to.equal(400);
        expect(res.body.success).to.equal(false);
    });

    it("returns 404 when movie is not found on detail lookup", async () => {
        const missingId = "675f10000000000000000199";
        Movie.findById = async () => null;

        const res = await request(app).get(`/api/movies/${missingId}`);

        expect(res.status).to.equal(404);
        expect(res.body.success).to.equal(false);
    });

    it("blocks unauthorized users from creating a movie", async () => {
        const noAuthRes = await request(app)
            .post("/api/movies")
            .send({ title: "Unauthorized Movie" });
        expect(noAuthRes.status).to.equal(401);

        const customerRes = await request(app)
            .post("/api/movies")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({ title: "Customer Attempt" });
        expect(customerRes.status).to.equal(403);
    });

    it("returns 400 when creating a movie with missing or invalid fields", async () => {
        const res = await request(app)
            .post("/api/movies")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                title: "",
                duration: -10,
                genre: []
            });

        expect(res.status).to.equal(400);
        expect(res.body.success).to.equal(false);
    });

    it("allows admin to create a valid movie", async () => {
        Movie.create = async (data) => ({
            _id: "675f10000000000000000102",
            ...data
        });

        const res = await request(app)
            .post("/api/movies")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                title: "Kandy Horizon",
                description: "Historical drama set in the hill country.",
                genre: ["Drama", "History"],
                duration: 142,
                language: "Sinhala",
                releaseDate: "2027-01-15",
                posterUrl: "https://example.com/posters/kandy-horizon.jpg",
                trailerUrl: "https://example.com/trailers/kandy-horizon",
                status: "coming_soon"
            });

        expect(res.status).to.equal(201);
        expect(res.body.success).to.equal(true);
        expect(res.body.data.title).to.equal("Kandy Horizon");
    });

    it("blocks unauthorized users from updating or deactivating a movie", async () => {
        const movieId = "675f10000000000000000101";

        const putNoAuth = await request(app)
            .put(`/api/movies/${movieId}`)
            .send({ duration: 130 });
        expect(putNoAuth.status).to.equal(401);

        const putCustomer = await request(app)
            .put(`/api/movies/${movieId}`)
            .set("Authorization", `Bearer ${customerToken}`)
            .send({ duration: 130 });
        expect(putCustomer.status).to.equal(403);

        const deleteNoAuth = await request(app)
            .delete(`/api/movies/${movieId}`);
        expect(deleteNoAuth.status).to.equal(401);

        const deleteCustomer = await request(app)
            .delete(`/api/movies/${movieId}`)
            .set("Authorization", `Bearer ${customerToken}`);
        expect(deleteCustomer.status).to.equal(403);
    });

    it("returns 400 for invalid movie ID on update and deactivate", async () => {
        const updateRes = await request(app)
            .put("/api/movies/invalid-movie-id")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ duration: 120 });
        expect(updateRes.status).to.equal(400);
        expect(updateRes.body.success).to.equal(false);

        const deleteRes = await request(app)
            .delete("/api/movies/invalid-movie-id")
            .set("Authorization", `Bearer ${adminToken}`);
        expect(deleteRes.status).to.equal(400);
        expect(deleteRes.body.success).to.equal(false);
    });

    it("returns 400 when updating a movie with invalid payload", async () => {
        const movieId = "675f10000000000000000101";

        const res = await request(app)
            .put(`/api/movies/${movieId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ duration: -5, status: "unknown_status" });

        expect(res.status).to.equal(400);
        expect(res.body.success).to.equal(false);
    });

    it("allows admin to update an existing movie", async () => {
        const movieId = "675f10000000000000000101";
        Movie.findByIdAndUpdate = async (id, update) => ({
            _id: id,
            title: "Colombo Nights",
            duration: update.$set.duration,
            status: update.$set.status
        });

        const res = await request(app)
            .put(`/api/movies/${movieId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ duration: 132, status: "now_showing" });

        expect(res.status).to.equal(200);
        expect(res.body.success).to.equal(true);
        expect(res.body.data.duration).to.equal(132);
    });

    it("returns 404 when updating a non-existent movie", async () => {
        const missingId = "675f10000000000000000199";
        Movie.findByIdAndUpdate = async () => null;

        const res = await request(app)
            .put(`/api/movies/${missingId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ duration: 125 });

        expect(res.status).to.equal(404);
        expect(res.body.success).to.equal(false);
    });

    it("safely deactivates a movie instead of deleting it", async () => {
        const movieId = "675f10000000000000000101";
        const movieDoc = {
            _id: movieId,
            title: "Colombo Nights",
            status: "now_showing",
            save: async function () {
                return this;
            }
        };

        Movie.findById = async () => movieDoc;

        const res = await request(app)
            .delete(`/api/movies/${movieId}`)
            .set("Authorization", `Bearer ${adminToken}`);

        expect(res.status).to.equal(200);
        expect(res.body.success).to.equal(true);
        expect(res.body.data.status).to.equal("inactive");
    });

    it("returns 404 when deactivating a non-existent movie", async () => {
        const missingId = "675f10000000000000000199";
        Movie.findById = async () => null;

        const res = await request(app)
            .delete(`/api/movies/${missingId}`)
            .set("Authorization", `Bearer ${adminToken}`);

        expect(res.status).to.equal(404);
        expect(res.body.success).to.equal(false);
    });
});