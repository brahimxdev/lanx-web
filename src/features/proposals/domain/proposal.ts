import type { paths } from "@/shared/api/schema";

type Proposals = paths["/api/v1/proposals"];
type OneProposal = paths["/api/v1/proposals/{id}"];

export type ProposalListQuery = NonNullable<Proposals["get"]["parameters"]["query"]>;
export type ProposalListItem =
  Proposals["get"]["responses"][200]["content"]["application/json"]["data"][number];
export type NewProposal = Proposals["post"]["requestBody"]["content"]["application/json"];

export type Proposal = OneProposal["get"]["responses"][200]["content"]["application/json"];
export type ProposalChanges = OneProposal["patch"]["requestBody"]["content"]["application/json"];
export type ProposalStatus = Proposal["status"];
export type ProposalProblem = Proposal["problems"][number];

export type ProposalActivity =
  paths["/api/v1/proposals/{id}/activity"]["get"]["responses"][200]["content"]["application/json"]["data"][number];
