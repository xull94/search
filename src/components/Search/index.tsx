import './style.scss';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { dashboard, bitable, DashboardState, IConfig } from "@lark-base-open/js-sdk";
import { Button, Input, Select, Table, Form, Tag, Spin, Empty } from '@douyinfe/semi-ui';
import { useConfig } from '../../hooks';
import { useTranslation } from 'react-i18next';
import classnames from 'classnames'
import { Item } from '../Item';
import { IconSearch } from '@douyinfe/semi-icons';

const { Option } = Select;

interface ISearchConfig {
  dataSource: string;
  searchField: string;
  displayFields: string[];
  pageSize: number;
  filters: IFilter[];
}

interface IFilter {
  field: string;
  operator: string;
  value: string;
}

const defaultConfig: ISearchConfig = {
  dataSource: '',
  searchField: '',
  displayFields: [],
  pageSize: 10,
  filters: []
};

const operators = [
  { value: 'contains', label: '包含' },
  { value: 'equals', label: '等于' },
  { value: 'startsWith', label: '开头是' },
  { value: 'endsWith', label: '结尾是' }
];

/** 搜索组件 */
export default function Search(props: { bgColor: string }) {
  const { t } = useTranslation();
  const [config, setConfig] = useState<ISearchConfig>(defaultConfig);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [tables, setTables] = useState<any[]>([]);
  const [fields, setFields] = useState<any[]>([]);

  const isCreate = dashboard.state === DashboardState.Create;
  const isConfig = dashboard.state === DashboardState.Config || isCreate;

  const timer = useRef<any>();

  // 获取所有表格
  useEffect(() => {
    if (!isConfig) return;
    bitable.base.getTableMetaList().then((list) => {
      setTables(list);
    });
  }, [isConfig]);

  // 获取选中表格的字段
  useEffect(() => {
    if (!config.dataSource || !isConfig) return;
    bitable.base.getTableById(config.dataSource).then((table) => {
      table.getFieldMetaList().then((fieldList) => {
        setFields(fieldList);
      });
    });
  }, [config.dataSource, isConfig]);

  const updateConfig = useCallback((res: IConfig) => {
    if (timer.current) {
      clearTimeout(timer.current);
    }
    const { customConfig } = res;
    if (customConfig) {
      const typedConfig = customConfig as any;
      setConfig({
        dataSource: String(typedConfig.dataSource || ''),
        searchField: String(typedConfig.searchField || ''),
        displayFields: Array.isArray(typedConfig.displayFields) ? typedConfig.displayFields : [],
        pageSize: Number(typedConfig.pageSize || 10),
        filters: Array.isArray(typedConfig.filters) ? typedConfig.filters : []
      });
      timer.current = setTimeout(() => {
        dashboard.setRendered();
      }, 3000);
    }
  }, []);

  useConfig(updateConfig);

  // 执行搜索
  const handleSearch = useCallback(async () => {
    if (!config.dataSource || !config.searchField) return;
    
    setLoading(true);
    try {
      const table = await bitable.base.getTableById(config.dataSource);
      const records = await table.getRecords({ pageSize: config.pageSize });
      
      let results = records.records;
      
      // 关键词过滤
      if (searchKeyword) {
        results = results.filter((record: any) => {
          const fieldValue = record.fields[config.searchField];
          if (!fieldValue) return false;
          const valueStr = String(fieldValue).toLowerCase();
          return valueStr.includes(searchKeyword.toLowerCase());
        });
      }
      
      // 筛选条件过滤
      config.filters.forEach((filter) => {
        if (!filter.field || !filter.value) return;
        results = results.filter((record: any) => {
          const fieldValue = String(record.fields[filter.field] || '').toLowerCase();
          const filterValue = filter.value.toLowerCase();
          
          switch (filter.operator) {
            case 'equals':
              return fieldValue === filterValue;
            case 'startsWith':
              return fieldValue.startsWith(filterValue);
            case 'endsWith':
              return fieldValue.endsWith(filterValue);
            case 'contains':
            default:
              return fieldValue.includes(filterValue);
          }
        });
      });
      
      setSearchResults(results);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  }, [config, searchKeyword]);

  // 生成表格列
  const columns = useMemo(() => {
    if (!config.displayFields.length) return [];
    
    return config.displayFields.map((fieldId) => {
      const field = fields.find((f) => f.id === fieldId);
      return {
        title: field?.name || fieldId,
        dataIndex: fieldId,
        key: fieldId,
        render: (_: any, record: any) => {
          const value = record.fields[fieldId];
          if (value === null || value === undefined) return '-';
          if (typeof value === 'object') {
            return JSON.stringify(value);
          }
          return String(value);
        }
      };
    });
  }, [config.displayFields, fields]);

  return (
    <main style={{ backgroundColor: props.bgColor }} className={classnames({ 'main-config': isConfig, 'main': true })}>
      <div className='content'>
        {!isConfig && !config.dataSource && (
          <div className='empty-state'>
            <Empty description={t('please.config')} />
          </div>
        )}
        
        {!isConfig && config.dataSource && (
          <div className='search-container'>
            <div className='search-bar'>
              <Input
                prefix={<IconSearch />}
                placeholder={t('search.placeholder')}
                value={searchKeyword}
                onChange={(value) => setSearchKeyword(value)}
                onEnterPress={handleSearch}
                style={{ width: 300 }}
              />
              <Button type='primary' onClick={handleSearch} loading={loading}>
                {t('search.button')}
              </Button>
            </div>
            
            <div className='search-results'>
              <Spin spinning={loading}>
                {searchResults.length > 0 ? (
                  <Table
                    columns={columns}
                    dataSource={searchResults}
                    pagination={{ pageSize: config.pageSize }}
                    empty={t('search.noData')}
                  />
                ) : (
                  !loading && searchKeyword && <Empty description={t('search.noData')} />
                )}
              </Spin>
            </div>
          </div>
        )}
      </div>
      
      {isConfig && (
        <ConfigPanel
          config={config}
          setConfig={setConfig}
          tables={tables}
          fields={fields}
          t={t}
        />
      )}
    </main>
  );
}

interface IConfigPanelProps {
  config: ISearchConfig;
  setConfig: React.Dispatch<React.SetStateAction<ISearchConfig>>;
  tables: any[];
  fields: any[];
  t: any;
}

function ConfigPanel({ config, setConfig, tables, fields, t }: IConfigPanelProps) {
  const handleSaveConfig = () => {
    dashboard.saveConfig({
      customConfig: config,
      dataConditions: [],
    } as any);
  };

  const addFilter = () => {
    setConfig((prev) => ({
      ...prev,
      filters: [...prev.filters, { field: '', operator: 'contains', value: '' }]
    }));
  };

  const removeFilter = (index: number) => {
    setConfig((prev) => ({
      ...prev,
      filters: prev.filters.filter((_, i) => i !== index)
    }));
  };

  const updateFilter = (index: number, key: keyof IFilter, value: string) => {
    setConfig((prev) => ({
      ...prev,
      filters: prev.filters.map((filter, i) => 
        i === index ? { ...filter, [key]: value } : filter
      )
    }));
  };

  return (
    <div className='config-panel'>
      <div className='form'>
        <Item label={t('label.dataSource')}>
          <Select
            placeholder={t('placeholder.select')}
            value={config.dataSource}
            onChange={(value) => setConfig({ ...config, dataSource: value as string, searchField: '', displayFields: [] })}
            style={{ width: '100%' }}
          >
            {tables.map((table) => (
              <Option key={table.id} value={table.id}>{table.name}</Option>
            ))}
          </Select>
        </Item>

        {config.dataSource && (
          <>
            <Item label={t('label.searchField')}>
              <Select
                placeholder={t('placeholder.select')}
                value={config.searchField}
                onChange={(value) => setConfig({ ...config, searchField: value as string })}
                style={{ width: '100%' }}
              >
                {fields.map((field) => (
                  <Option key={field.id} value={field.id}>{field.name}</Option>
                ))}
              </Select>
            </Item>

            <Item label={t('label.displayFields')}>
              <Select
                placeholder={t('placeholder.select')}
                value={config.displayFields}
                onChange={(value) => setConfig({ ...config, displayFields: value as string[] })}
                style={{ width: '100%' }}
                multiple
              >
                {fields.map((field) => (
                  <Option key={field.id} value={field.id}>{field.name}</Option>
                ))}
              </Select>
            </Item>

            <Item label={t('label.pageSize')}>
              <Select
                value={config.pageSize}
                onChange={(value) => setConfig({ ...config, pageSize: value as number })}
                style={{ width: '100%' }}
              >
                <Option value={5}>5</Option>
                <Option value={10}>10</Option>
                <Option value={20}>20</Option>
                <Option value={50}>50</Option>
              </Select>
            </Item>

            <Item label={t('label.filter')}>
              <div className='filter-list'>
                {config.filters.map((filter, index) => (
                  <div key={index} className='filter-item'>
                    <Select
                      placeholder='字段'
                      value={filter.field}
                      onChange={(value) => updateFilter(index, 'field', value as string)}
                      style={{ width: 100 }}
                    >
                      {fields.map((field) => (
                        <Option key={field.id} value={field.id}>{field.name}</Option>
                      ))}
                    </Select>
                    <Select
                      value={filter.operator}
                      onChange={(value) => updateFilter(index, 'operator', value as string)}
                      style={{ width: 100 }}
                    >
                      {operators.map((op) => (
                        <Option key={op.value} value={op.value}>{op.label}</Option>
                      ))}
                    </Select>
                    <Input
                      placeholder='值'
                      value={filter.value}
                      onChange={(value) => updateFilter(index, 'value', value)}
                      style={{ width: 100 }}
                    />
                    <Button type='danger' onClick={() => removeFilter(index)}>删除</Button>
                  </div>
                ))}
                <Button type='tertiary' onClick={addFilter}>{t('label.addFilter')}</Button>
              </div>
            </Item>
          </>
        )}
      </div>

      <Button
        className='btn'
        theme='solid'
        onClick={handleSaveConfig}
      >
        {t('confirm')}
      </Button>
    </div>
  );
}
