import { http, HttpResponse } from "msw";
import type { paths } from "@/shared/api/schema";
import { API_URL, server } from "./server";

type BusinessProfile =
  paths["/api/v1/me/business"]["get"]["responses"][200]["content"]["application/json"];

export const BUSINESS = `${API_URL}/api/v1/me/business`;

export const NO_BUSINESS: BusinessProfile = {
  businessName: null,
  legalName: null,
  taxId: null,
  addressLine1: null,
  addressLine2: null,
  city: null,
  region: null,
  postalCode: null,
  country: null,
  phone: null,
  website: null,
  profession: null,
  professionOther: null,
  professionLabel: null,
  paymentTermsDays: 14,
  logoUrl: null,
  logoFileId: null,
  updatedAt: null,
};

type Body = Partial<BusinessProfile>;

/** Keeps what is sent, as the API does, unless `answers` says otherwise. */
export const answerBusiness = (
  stored: Body = {},
  ...answers: (() => Response | Promise<Response>)[]
) => {
  const bodies: Body[] = [];
  let saved = { ...NO_BUSINESS, ...stored };
  server.use(
    http.get(BUSINESS, () => HttpResponse.json(saved)),
    http.patch(BUSINESS, async ({ request }) => {
      const body = (await request.json()) as Body;
      const answer = answers[bodies.length];
      bodies.push(body);
      if (answer) return (await answer()) as HttpResponse<null>;
      saved = { ...saved, ...body };
      if (saved.profession !== "other") saved = { ...saved, professionOther: null };
      if (body.logoFileId !== undefined) {
        const logoUrl = body.logoFileId === null ? null : `https://a.test/${body.logoFileId}`;
        saved = { ...saved, logoUrl };
      }
      return HttpResponse.json(saved);
    }),
  );
  return bodies;
};

export const COUNTRIES = `${API_URL}/api/v1/reference/countries`;
export const CURRENCIES = `${API_URL}/api/v1/reference/currencies`;
export const PROFESSIONS = `${API_URL}/api/v1/reference/professions`;

export const answerReference = () =>
  server.use(
    http.get(COUNTRIES, () =>
      HttpResponse.json({
        data: [
          { code: "GH", name: "Ghana", defaultCurrency: "GHS" },
          { code: "NG", name: "Nigeria", defaultCurrency: "NGN" },
        ],
      }),
    ),
    http.get(CURRENCIES, () =>
      HttpResponse.json({
        data: [
          { code: "JPY", name: "Japanese Yen", symbol: "¥", narrowSymbol: "¥", minorUnits: 0 },
          {
            code: "KWD",
            name: "Kuwaiti Dinar",
            symbol: "KWD",
            narrowSymbol: "KWD",
            minorUnits: 3,
          },
          { code: "USD", name: "US Dollar", symbol: "$", narrowSymbol: "$", minorUnits: 2 },
        ],
      }),
    ),
    http.get(PROFESSIONS, () =>
      HttpResponse.json({
        data: [
          { code: "web_developer", label: "Web developer", category: "development" },
          { code: "tutor", label: "Tutor", category: "education" },
          { code: "other", label: "Other", category: "other" },
        ],
      }),
    ),
  );
