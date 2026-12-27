

import CodeManagePage from '../pages/CodeManagePage';
import LayoutReadOnlyPage from '../features/devGuide/layouts/LayoutReadOnlyPage';
import LayoutEditablePage from '../features/devGuide/layouts/LayoutEditablePage';
import ManualManagePage from '../features/manuals/ManualManagePage';
import HomePage from '../pages/HomePage';
import ProgramManagePage from '../pages/ProgramManagePage';
import MenuManagePage from '../pages/MenuManagePage';
import UserManagePage from '../pages/UserManagePage';
import { SearchSampleType1Page } from '../features/devGuide/searchSampleType1';
import { SearchSampleType2Page } from '../features/devGuide/searchSampleType2';
import { TermCurationPage } from '../features/system/termCuration';
import { DomainManagePage } from '../features/system/domainManage';
import { WordManagePage } from '../features/system/wordManage';
import { TableManagePage } from '../features/system/tableManage';
import { DocumentNumberManagePage } from '../features/system/documentNumberManagement';
import { DocumentCenterPage } from '../features/devGuide/documentCenter';
import { LlmFileTestPage } from '../features/devGuide/llmFileTest';
import { applicationModules } from './moduleRegistry';
import { discoveredPrograms } from './programDiscovery';
import type { ProgramComponentMap } from '../types/adminShell';

/** BaseKit Core PROGRAM_KEY와 실제 React 화면 구현의 연결이다. */
const coreProgramComponents: ProgramComponentMap = {
  MANUAL_MGMT: () => <ManualManagePage />,
  DEV_LAYOUT_READ: () => <LayoutReadOnlyPage />,
  DEV_LAYOUT_EDIT: () => <LayoutEditablePage />,
  HOME: () => <HomePage />,
  USER_MGMT: () => <UserManagePage />,
  COMMON_CODE_MGMT: () => <CodeManagePage />,
  PROGRAM_MGMT: () => <ProgramManagePage />,
  MENU_MGMT: () => <MenuManagePage />,
  TABLE_MGMT: () => <TableManagePage />,
  DOC_NUMBER_MGMT: () => <DocumentNumberManagePage />,
  TERM_CURATION: () => <TermCurationPage />,
  WORD_MGMT: () => <WordManagePage />,
  DOMAIN_MGMT: () => <DomainManagePage />,
  DOCUMENT_CENTER: () => <DocumentCenterPage />,
  DEV_SEARCH_SAMPLE_TYPE_1: () => <SearchSampleType1Page />,
  DEV_SEARCH_SAMPLE_TYPE_2: () => <SearchSampleType2Page />,
  DEV_LLM_FILE_TEST: () => <LlmFileTestPage />,
};

const moduleProgramComponents = applicationModules.reduce<ProgramComponentMap>((components, module) => {
  Object.keys(module.components).forEach((programKey) => {
    if (coreProgramComponents[programKey] || components[programKey]) {
      throw new Error(`Module Component PROGRAM_KEY 중복: ${programKey}`);
    }
  });
  return { ...components, ...module.components };
}, {});

const discoveredProgramComponents = discoveredPrograms.reduce<ProgramComponentMap>(
    (components, program) => {

      if (
          coreProgramComponents[program.programKey] ||
          moduleProgramComponents[program.programKey] ||
          components[program.programKey]
      ) {
        throw new Error(`Discovered PROGRAM_KEY 중복: ${program.programKey}`);
      }

      components[program.programKey] = () => <program.component />;

      return components;
    },
    {},
);

/** Host가 Core와 Product Module Component를 최종 조립한다. */
export const programComponents: ProgramComponentMap = {
  ...coreProgramComponents,
  ...moduleProgramComponents,
  ...discoveredProgramComponents,
};

