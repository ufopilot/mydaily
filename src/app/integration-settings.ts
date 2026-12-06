export type IntegrationSettings = {
  jiraBaseUrl: string;
  jiraEmail: string;
  jiraApiToken: string;
  microsoftClientId: string;
  microsoftTenantId: string;
  microsoftRedirectUri: string;
};

export const initialIntegrationSettings: IntegrationSettings = {
  jiraBaseUrl: "",
  jiraEmail: "",
  jiraApiToken: "",
  microsoftClientId: "",
  microsoftTenantId: "",
  microsoftRedirectUri: "",
};
