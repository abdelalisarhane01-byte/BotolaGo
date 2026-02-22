import axios from 'axios';
import { SPORTMONKS_API_TOKEN, SPORTMONKS_BASE_URL } from '../config/env';

const api = axios.create({
  baseURL: SPORTMONKS_BASE_URL,
  params: {
    api_token: SPORTMONKS_API_TOKEN,
  },
});

export default api;
