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

    it("returns 400 for invalid movie ID on detail lookup", async () => {
        const res = await request(app).get("/api/movies/not-a-valid-id");
        expect(res.status).to.equal(400);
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
});