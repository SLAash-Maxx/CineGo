import api from "../../../services/api.js";
import {
    parseTicketScanInput,
    normalizeTicketPayload,
    createTicketCheckInService
} from "./ticketCheckInClient.js";

const ticketCheckInService = createTicketCheckInService(api);

export {
    parseTicketScanInput,
    normalizeTicketPayload,
    createTicketCheckInService
};

export const { verifyTicket, checkInTicket } = ticketCheckInService;
export default ticketCheckInService;
