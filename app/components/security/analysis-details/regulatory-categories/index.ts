import Component from '@glimmer/component';
import { action } from '@ember/object';
import { inject as service } from '@ember/service';
import { cached, tracked } from '@glimmer/tracking';
import { task } from 'ember-concurrency';

import ENUMS from 'irene/enums';
import parseError from 'irene/utils/parse-error';

import type ArrayProxy from '@ember/array/proxy';
import type Store from 'ember-data/store';
import type SecurityAnalysisModel from 'irene/models/security/analysis';
import type OwaspModel from 'irene/models/owasp';
import type OwaspMobile2024Model from 'irene/models/owaspmobile2024';
import type OwaspApi2023Model from 'irene/models/owaspapi2023';
import type PcidssModel from 'irene/models/pcidss';
import type HipaaModel from 'irene/models/hipaa';
import type MstgModel from 'irene/models/mstg';
import type MasvsModel from 'irene/models/masvs';
import type AsvsModel from 'irene/models/asvs';
import type CweModel from 'irene/models/cwe';
import type GdprModel from 'irene/models/gdpr';
import type Nistsp80053Model from 'irene/models/nistsp80053';
import type Nistsp800171Model from 'irene/models/nistsp800171';
import type IntlService from 'ember-intl/services/intl';
import type DoraModel from 'irene/models/dora';
import type SamaModel from 'irene/models/sama';
import type Pcidss4Model from 'irene/models/pcidss4';
import type EucraModel from 'irene/models/eucra';
import type PopiaModel from 'irene/models/popia';

type RegulatoryCategoryOptionKeys =
  | 'owasp'
  | 'owaspmobile2024'
  | 'owaspapi2023'
  | 'pcidss'
  | 'pcidss4'
  | 'hipaa'
  | 'masvs'
  | 'mstg'
  | 'asvs'
  | 'cwe'
  | 'gdpr'
  | 'nistsp800171'
  | 'nistsp80053'
  | 'sama'
  | 'dora'
  | 'eucra'
  | 'popia';

type RegulatoryCategoryModels =
  | OwaspModel
  | OwaspMobile2024Model
  | OwaspApi2023Model
  | PcidssModel
  | Pcidss4Model
  | HipaaModel
  | MstgModel
  | MasvsModel
  | AsvsModel
  | CweModel
  | GdprModel
  | Nistsp80053Model
  | Nistsp800171Model
  | SamaModel
  | DoraModel
  | EucraModel
  | PopiaModel;

type RegulatoryDataModel<T> = ArrayProxy<T> | null;

export interface SecurityAnalysisDetailsRegulatoryCategoriesComponentSignature {
  Args: {
    analysis: SecurityAnalysisModel | null;
    onAnalysisPropsChange?: () => void;
  };
}

export default class SecurityAnalysisDetailsRegulatoryCategoriesComponent extends Component<SecurityAnalysisDetailsRegulatoryCategoriesComponentSignature> {
  @service declare store: Store;
  @service declare notifications: NotificationService;
  @service declare intl: IntlService;

  @tracked openCategoryKey: string | null = null;
  @tracked owaspsData: RegulatoryDataModel<OwaspModel> = null;
  @tracked owaspmobile2024sData: RegulatoryDataModel<OwaspMobile2024Model> =
    null;

  @tracked owaspapi2023sData: RegulatoryDataModel<OwaspApi2023Model> = null;
  @tracked pcidssesData: RegulatoryDataModel<PcidssModel> = null;
  @tracked pcidss4sData: RegulatoryDataModel<Pcidss4Model> = null;
  @tracked hipaasData: RegulatoryDataModel<HipaaModel> = null;
  @tracked mstgsData: RegulatoryDataModel<MstgModel> = null;
  @tracked masvsesData: RegulatoryDataModel<MasvsModel> = null;
  @tracked asvsesData: RegulatoryDataModel<AsvsModel> = null;
  @tracked cwesData: RegulatoryDataModel<CweModel> = null;
  @tracked gdprsData: RegulatoryDataModel<GdprModel> = null;
  @tracked nistsp80053sData: RegulatoryDataModel<Nistsp80053Model> = null;
  @tracked nistsp800171sData: RegulatoryDataModel<Nistsp800171Model> = null;
  @tracked samaData: RegulatoryDataModel<SamaModel> = null;
  @tracked doraData: RegulatoryDataModel<DoraModel> = null;
  @tracked eucraData: RegulatoryDataModel<EucraModel> = null;
  @tracked popiaData: RegulatoryDataModel<PopiaModel> = null;

  risks = ENUMS.RISK.CHOICES;

  constructor(
    owner: object,
    args: SecurityAnalysisDetailsRegulatoryCategoriesComponentSignature['Args']
  ) {
    super(owner, args);

    this.loadAllRegulatoryCategoryData.perform();
  }

  get tPleaseTryAgain() {
    return this.intl.t('pleaseTryAgain');
  }

  get analysis() {
    return this.args.analysis;
  }

  get owaspMobile2024Exists() {
    return !!this.analysis?.owaspmobile2024?.length;
  }

  get pcidssExists() {
    return !!this.analysis?.pcidss?.length;
  }

  get owasps() {
    return this.owaspsData?.slice() || [];
  }

  get owaspapi2023s() {
    return this.owaspapi2023sData?.slice() || [];
  }

  get owaspmobile2024s() {
    return this.owaspmobile2024sData?.slice() || [];
  }

  get pcidsses() {
    return this.pcidssesData?.slice() || [];
  }

  get pcidss4s() {
    return this.pcidss4sData?.slice() || [];
  }

  get hipaas() {
    return this.hipaasData?.slice() || [];
  }

  get mstgs() {
    return this.mstgsData?.slice() || [];
  }

  get masvses() {
    return this.masvsesData?.slice() || [];
  }

  get asvses() {
    return this.asvsesData?.slice() || [];
  }

  get cwes() {
    return this.cwesData?.slice() || [];
  }

  get gdprs() {
    return this.gdprsData?.slice() || [];
  }

  get nistsp80053s() {
    return this.nistsp80053sData?.slice() || [];
  }

  get nistsp800171s() {
    return this.nistsp800171sData?.slice() || [];
  }

  get sama() {
    return this.samaData?.slice() || [];
  }

  get doras() {
    return this.doraData?.slice() || [];
  }

  get eucras() {
    return this.eucraData?.slice() || [];
  }

  get popias() {
    return this.popiaData?.slice() || [];
  }

  @cached
  get regulatoryCategories() {
    return [
      {
        key: 'owasp',
        title: 'OWASP Category',
        placeholder: 'Select OWASP Categories',
        labelKeys: ['code', 'year', 'title'],
        selected: this.analysis?.owasp ?? [],
        options: this.owasps,
        onChange: this.onCategorySelect('owasp'),
        hidden: this.owaspMobile2024Exists,
      },
      {
        key: 'owaspmobile2024',
        title: 'OWASP Mobile Top 10 (2024)',
        placeholder: 'Select OWASP Mobile Top 10 (2024)',
        labelKeys: ['code', 'year', 'title'],
        selected: this.analysis?.owaspmobile2024 ?? [],
        options: this.owaspmobile2024s,
        onChange: this.onCategorySelect('owaspmobile2024'),
      },
      {
        key: 'owaspapi2023',
        title: 'OWASP API TOP 10 (2023)',
        placeholder: 'Select OWASP API TOP 10 (2023)',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.owaspapi2023 ?? [],
        options: this.owaspapi2023s,
        onChange: this.onCategorySelect('owaspapi2023'),
      },
      {
        key: 'pcidss',
        title: 'PCI-DSS Risk Category',
        placeholder: 'Select PCI-DSS Risk Category',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.pcidss ?? [],
        options: this.pcidsses,
        onChange: this.onCategorySelect('pcidss'),
      },
      {
        key: 'pcidss4',
        title: 'PCI-DSS Risk Category (v 4.0)',
        placeholder: 'Select PCI-DSS Risk Category (v 4.0)',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.pcidss4 ?? [],
        options: this.pcidss4s,
        onChange: this.onCategorySelect('pcidss4'),
        hidden: this.pcidssExists,
      },
      {
        key: 'hipaa',
        title: 'HIPAA Sections',
        placeholder: 'Select HIPAA Sections',
        labelKeys: ['code', 'safeguard', 'title'],
        selected: this.analysis?.hipaa ?? [],
        options: this.hipaas,
        onChange: this.onCategorySelect('hipaa'),
      },
      {
        key: 'masvs',
        title: 'OWASP MASVS (v2) Requirements',
        placeholder: 'Select OWASP MASVS (v2) Requirements',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.masvs ?? [],
        options: this.masvses,
        onChange: this.onCategorySelect('masvs'),
      },
      {
        key: 'mstg',
        title: 'MSTG Requirements',
        placeholder: 'Select MSTG Requirements',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.mstg ?? [],
        options: this.mstgs,
        onChange: this.onCategorySelect('mstg'),
      },
      {
        key: 'asvs',
        title: 'ASVS Requirements',
        placeholder: 'Select ASVS Requirements',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.asvs ?? [],
        options: this.asvses,
        onChange: this.onCategorySelect('asvs'),
      },
      {
        key: 'cwe',
        title: 'CWE Weaknesses',
        placeholder: 'Select CWE Weaknesses',
        labelKeys: ['code', 'url'],
        selected: this.analysis?.cwe ?? [],
        options: this.cwes,
        onChange: this.onCategorySelect('cwe'),
      },
      {
        key: 'gdpr',
        title: 'GDPR Articles',
        placeholder: 'Select GDPR Articles',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.gdpr ?? [],
        options: this.gdprs,
        onChange: this.onCategorySelect('gdpr'),
      },
      {
        key: 'nistsp800171',
        title: 'NIST SP 800-171',
        placeholder: 'Select NIST SP 800-171',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.nistsp800171 ?? [],
        options: this.nistsp800171s,
        onChange: this.onCategorySelect('nistsp800171'),
      },
      {
        key: 'nistsp80053',
        title: 'NIST SP 800-53',
        placeholder: 'Select NIST SP 800-53',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.nistsp80053 ?? [],
        options: this.nistsp80053s,
        onChange: this.onCategorySelect('nistsp80053'),
      },
      {
        key: 'sama',
        title: 'Saudi Arabian Monetary Authority',
        placeholder: 'Select Saudi Arabian Monetary Authority',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.sama ?? [],
        options: this.sama,
        onChange: this.onCategorySelect('sama'),
      },
      {
        key: 'dora',
        title: 'Digital Operational Resilience Act',
        placeholder: 'Select DORA',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.dora ?? [],
        options: this.doras,
        onChange: this.onCategorySelect('dora'),
      },
      {
        key: 'eucra',
        title: 'EU Cyber Resilience Act',
        placeholder: 'Select EU CRA',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.eucra ?? [],
        options: this.eucras,
        onChange: this.onCategorySelect('eucra'),
      },
      {
        key: 'popia',
        title: 'Protection of Personal Information Act',
        placeholder: 'Select POPIA',
        labelKeys: ['code', 'title'],
        selected: this.analysis?.popia ?? [],
        options: this.popias,
        onChange: this.onCategorySelect('popia'),
      },
    ] as Array<{
      key: RegulatoryCategoryOptionKeys;
      title: string;
      placeholder: string;
      labelKeys: string[];
      selected: Array<RegulatoryCategoryModels>;
      options: Array<RegulatoryCategoryModels>;
      onChange: <T extends RegulatoryCategoryOptionKeys>(
        value: SecurityAnalysisModel[T]
      ) => void;
      hidden?: boolean;
    }>;
  }

  @action isCategoryOpen(key: string) {
    return this.openCategoryKey === key;
  }

  @action toggleCategory(key: string) {
    this.openCategoryKey = this.openCategoryKey === key ? null : key;
  }

  @action removeCategoryValue(
    key: RegulatoryCategoryOptionKeys,
    selected: Array<RegulatoryCategoryModels>,
    value: RegulatoryCategoryModels
  ) {
    const remainingCategories: Array<RegulatoryCategoryModels> = [];

    selected.forEach((item) => {
      if (item.id !== value.id) {
        remainingCategories.push(item);
      }
    });

    this.analysis?.set(key, remainingCategories);
    this.args.onAnalysisPropsChange?.();
  }

  @action onCategorySelect(key: RegulatoryCategoryOptionKeys) {
    return (value: SecurityAnalysisModel[RegulatoryCategoryOptionKeys]) =>
      this.handleCategorySelect(key, value);
  }

  @action handleCategorySelect(
    key: RegulatoryCategoryOptionKeys,
    value: SecurityAnalysisModel[typeof key]
  ) {
    this.analysis?.set(key, value);

    // Categories are hasMany relationships, which never set
    // hasDirtyAttributes, so the page is told about the edit directly.
    this.args.onAnalysisPropsChange?.();
  }

  @action getCategoryOptionLabel<T extends RegulatoryCategoryModels>(
    value: T,
    keys: Array<string>
  ) {
    return keys.reduce(
      (currLabel, key) =>
        `${currLabel} ${currLabel ? ' - ' : ''} ${value[key as keyof typeof value]}`,
      ''
    );
  }

  loadAllRegulatoryCategoryData = task(async () => {
    try {
      // The 17 lists are independent: request them together. Each list is
      // assigned as soon as it arrives.
      await Promise.all([
        this.store.findAll('owasp').then((data) => (this.owaspsData = data)),
        this.store
          .findAll('owaspmobile2024')
          .then((data) => (this.owaspmobile2024sData = data)),
        this.store
          .findAll('owaspapi2023')
          .then((data) => (this.owaspapi2023sData = data)),
        this.store.findAll('pcidss').then((data) => (this.pcidssesData = data)),
        this.store.findAll('hipaa').then((data) => (this.hipaasData = data)),
        this.store.findAll('mstg').then((data) => (this.mstgsData = data)),
        this.store.findAll('masvs').then((data) => (this.masvsesData = data)),
        this.store.findAll('asvs').then((data) => (this.asvsesData = data)),
        this.store.findAll('cwe').then((data) => (this.cwesData = data)),
        this.store.findAll('gdpr').then((data) => (this.gdprsData = data)),
        this.store
          .findAll('nistsp80053')
          .then((data) => (this.nistsp80053sData = data)),
        this.store
          .findAll('nistsp800171')
          .then((data) => (this.nistsp800171sData = data)),
        this.store.findAll('sama').then((data) => (this.samaData = data)),
        this.store
          .findAll('pcidss4')
          .then((data) => (this.pcidss4sData = data)),
        this.store.findAll('dora').then((data) => (this.doraData = data)),
        this.store.findAll('eucra').then((data) => (this.eucraData = data)),
        this.store.findAll('popia').then((data) => (this.popiaData = data)),
      ]);
    } catch (error) {
      this.notifications.error(parseError(error, this.tPleaseTryAgain));
    }
  });
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Security::AnalysisDetails::RegulatoryCategories': typeof SecurityAnalysisDetailsRegulatoryCategoriesComponent;
  }
}
