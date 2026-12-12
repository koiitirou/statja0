'use client';
import regeneratorRuntime from 'regenerator-runtime';
import {
  useTable,
  useSortBy,
  useFilters,
  useGlobalFilter,
  useAsyncDebounce,
  useRowSelect,
  usePagination,
} from 'react-table';
import { useMemo, Fragment, useState, useEffect, memo } from 'react';
import React from 'react';
import {
  Box,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  IconButton,
  Button,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import index_data from '@/components/prefecture/index_data.json';
import classes from '@/components/d3css/retable.module.css';
import Search_dpc from '@/components/data/function/search_dpc';
import Link from 'next/link';
import { matchSorter } from 'match-sorter';
import dynamic from 'next/dynamic';
import { server } from '@/components/config';
import { json } from 'd3-fetch';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Surface,
  Symbols,
} from 'recharts';
import palette1 from '@/components/dpc/palette.json';
import dpcList from '@/public/comp/data/link/dpc_ssg_list2.json';
import popularDpc from '@/components/ga_popular/dpc.json';
import { KpiRow, NextLinks, Tag, fmtNum, rich, LeadBox, YearTable, DpcAbout } from '@/components/ui';
import Pr2_map from '@/components/data/function/pr2_map';
import { tokens } from '@/theme';

// eslint-disable-next-line react/display-name
const IndeterminateCheckbox = React.forwardRef(({ indeterminate, ...rest }, ref) => {
  const defaultRef = React.useRef();
  const resolvedRef = ref || defaultRef;

  React.useEffect(() => {
    resolvedRef.current.indeterminate = indeterminate;
  }, [resolvedRef, indeterminate]);

  return (
    <>
      <input type='checkbox' ref={resolvedRef} {...rest} />
    </>
  );
});

const Select = dynamic(() => import('react-select').then((mod) => mod.default), {
  ssr: false,
  loading: () => null,
});

///////////////////////
///////////////都道府県
var options1 = [];
const o1 = Object.entries(index_data);
o1.forEach((s) => {
  s[1].forEach((t) => {
    options1.push(t.short_name);
  });
});

///////////////////////////
////////////////////////////////
function GlobalFilter({ preGlobalFilteredRows, globalFilter, setGlobalFilter }) {
  const count = preGlobalFilteredRows.length;
  const [value, setValue] = useState(globalFilter);
  const onChange = useAsyncDebounce((value) => {
    setGlobalFilter(value || undefined);
  }, 200);

  return (
    <label className='grow'>
      検索
      <input
        type='search'
        aria-label='病院名で絞り込む'
        value={value || ''}
        onChange={(e) => {
          setValue(e.target.value);
          onChange(e.target.value);
        }}
        placeholder={`病院名で絞り込む（${count} 件）`}
      />
    </label>
  );
}
function fuzzyTextFilterFn(rows, id, filterValue) {
  return matchSorter(rows, filterValue, { keys: [(row) => row.values[id]] });
}

// Let the table remove the filter if the string is empty
fuzzyTextFilterFn.autoRemove = (val) => !val;

//////////////////////////
////////////////App ()
const App = ({ ssg1, did1, graphList, time_list2, yearList, columns, dhsh, tArray, icdis, insight }) => {
  /////////////////
  const tDis = dhsh ? tArray.params.dext : ssg1.definition.dis;
  const DisDes = ({ tDis, ssg1, did1 }) => {
    return dhsh ? (
      <Typography variant='body1'>
        　※「{tDis}」はDPC分類「
        <Link prefetch={false} href={'/dpc/' + did1}>
          {ssg1.definition.dis}
        </Link>
        」 に含まれるため、参考として「{ssg1.definition.dis}
        」の治療実績についてまとめています。
      </Typography>
    ) : (
      ' '
    );
  };

  columns[1].Filter = SelectColumnFilter;
  /////////////////
  const [graph, setGraph] = useState(graphList[1]);
  const [mapMode, setMapMode] = useState('per');
  const [year, setYear] = useState(ssg1.definition.tim);
  const [summary, setSummary] = useState(ssg1);
  const [ydata, setYdata] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [init1, setInit1] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [did_list1, setDid] = useState(ssg1.definition.rank123_kok);
  const [dis_list1, setDnm] = useState(ssg1.definition.rank123_pre);
  useEffect(() => {
    setInit1([]);
  }, [year]);

  useEffect(() => {
    json(`${server}/retable/${did1}_all.json`).then((collection) => {
      setYdata(collection);
      setIsLoaded(true);
    });
    /////////////////
    if (did_list1 != undefined) {
      var init2 = {
        selectedRowIds: {},
      };
      did_list1.forEach((v0, i0) => {
        if (i0 > 10) {
          return;
        }
        init2.selectedRowIds[summary.table.data.findIndex((s) => s.hkj[1] == v0)] = true;
      });
    } else {
      var init2 = {
        selectedRowIds: {
          0: true,
        },
      };
    }
    setInit1(init2);
  }, []);
  useEffect(() => {
    if (isLoaded & (ydata != null)) {
      setSummary(ydata[year][0]);
    }
  }, [ydata, isLoaded, year]);
  /////

  // Define a default UI for filtering

  const filterTypes = useMemo(
    () => ({
      fuzzyText: fuzzyTextFilterFn,
      text: (rows, id, filterValue) => {
        return rows.filter((row) => {
          const rowValue = row.values[id];
          return rowValue !== undefined
            ? String(rowValue).toLowerCase().startsWith(String(filterValue).toLowerCase())
            : true;
        });
      },
    }),
    [],
  );

  const data = summary.table.data;
  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    page,
    canPreviousPage,
    canNextPage,
    pageOptions,
    pageCount,
    gotoPage,
    nextPage,
    previousPage,
    prepareRow,
    preGlobalFilteredRows,
    visibleColumns,
    setGlobalFilter,
    state,
    selectedFlatRows,
    state: { selectedRowIds, pageIndex },
  } = useTable(
    {
      columns,
      data,
      initialState: { ...init1, pageSize: 100, pageIndex: 0 },
      filterTypes,
      autoResetFilters: false,
      autoResetSortBy: false,
      autoResetGlobalFilter: false,
      autoResetPage: false,
    },
    useFilters,
    useGlobalFilter,
    useSortBy,
    usePagination,
    useRowSelect,
    (hooks) => {
      hooks.visibleColumns.push((columns) => [
        {
          id: 'selection',
          Header: ({ getToggleAllRowsSelectedProps }) => (
            <div>
              <IndeterminateCheckbox {...getToggleAllRowsSelectedProps()} />
            </div>
          ),
          Cell: ({ row }) => (
            <div>
              <IndeterminateCheckbox {...row.getToggleRowSelectedProps()} />
            </div>
          ),
        },
        ...columns,
      ]);
    },
  );

  const title1 = `${tDis}の病院ランキング${ssg1.definition.time_min1}〜${ssg1.definition.time_max1}【入院数、手術件数】`;
  const description1 = `全国都道府県の${tDis}の病院ランキングです。治療実績（入院患者数、症例数）・手術件数・在院日数の推移を比較。${ssg1.definition.time_max1}年の1位は${ssg1.definition.rank123_pre[0]}で${ssg1.definition.rank123_val[0]}件、2位は${ssg1.definition.rank123_pre[1]}で${ssg1.definition.rank123_val[1]}件、3位は${ssg1.definition.rank123_pre[2]}で${ssg1.definition.rank123_val[2]}件でした。`;

  /////////////////column filter
  function SelectColumnFilter({ column: { filterValue, setFilter, preFilteredRows, id } }) {
    return (
      <select
        value={filterValue}
        onChange={(e) => {
          setFilter(e.target.value || undefined);
        }}
      >
        <option value=''>全国</option>
        {options1.map((option, i) => {
          var aa1 = option;
          return (
            <option key={i} value={aa1}>
              {aa1}
            </option>
          );
        })}
      </select>
    );
  }

  const rep1 = {
    dpc: '病気名一覧',
    hospital: '病院一覧',
    alternative: '一般病名',
  };
  rep1[ssg1.definition.did] = tDis;
  rep1[dhsh] = tDis;

  ///////////////////////////////////////////////////
  const check_length = selectedFlatRows.length;
  useEffect(() => {
    if (ydata) {
      var did_list2 = [];
      var dis_list2 = [];
      selectedFlatRows.forEach((v, i) => {
        if (i > 10) {
          return;
        }
        did_list2.push(v.original.hkj[1]);
        dis_list2.push(v.original.hkj[0]);
      });
      setDid(did_list2);
      setDnm(dis_list2);
    }
  }, [check_length]);

  useEffect(() => {
    if (ydata && did_list1 != undefined) {
      var child1 = [];
      time_list2.forEach((v0, i0) => {
        var child2 = {};
        child2['year'] = v0;
        did_list1.forEach((v1, i1) => {
          var th_categories = ydata[v0][0].table.data.find((s0) => s0.hkj[1] == did_list1[i1]);
          var th_categories_base = ydata[time_list2[time_list2.length - 1]][0].table.data.find(
            (s0) => s0.hkj[1] == did_list1[i1],
          );
          if (th_categories && th_categories_base != undefined) {
            if (th_categories[graph.value] != '') {
              child2[th_categories_base.hkj[0]] = Number(th_categories[graph.value]);
            }
          }
        });
        child1.push(child2);
      });
      setChartData(child1);
    }
  }, [check_length, graph, did_list1]);
  //////////////////

  ///////////////////////////////////////////////////
  // 都道府県の絞り込み（表の見出しから、表の上のバーへ移した）
  const prefColumn = headerGroups.flatMap((hg) => hg.headers).find((c) => c.id === 'prefecture');
  const filterByPref = (name) => {
    if (prefColumn) prefColumn.setFilter(name || undefined);
    const el = document.getElementById('ranking');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // 要点の数字（選択中の年度に追従）
  const sumAll = summary.summary.find((s) => s.手術分類 == '合計') || summary.summary[summary.summary.length - 1];
  const top1 = summary.table.data[0];
  const kpiItems = [
    sumAll && { label: '治療実績（全国・合計）', value: fmtNum(sumAll.件数), unit: '件', note: `${summary.definition.tim}年度` },
    sumAll && { label: '平均在院日数（合計）', value: sumAll.在院日数, unit: '日', note: `${summary.definition.tim}年度` },
    { label: '掲載病院数', value: fmtNum(summary.table.data.length), unit: '病院', note: `${summary.definition.tim}年度` },
    top1 && { label: '全国1位', value: fmtNum(top1.kll), unit: '件', note: `${top1.hkj[0]}（${top1.pre}）` },
  ];

  // 次に見る
  const sameDept = dpcList
    .filter((s) => s.params.nid == ssg1.definition.nid && s.params.did != ssg1.definition.did)
    .sort((a, b) => Number(b.params.kll) - Number(a.params.kll))
    .slice(0, 6)
    .map((s) => ({ href: `/dpc/${s.params.did}`, label: s.params.dis, meta: `${fmtNum(s.params.kll)}件` }));
  const popular = popularDpc
    .filter((v) => !v.p.includes(`/dpc/${ssg1.definition.did}`))
    .slice(0, 6)
    .map((v) => ({ href: v.p, label: v.t }));
  const prefFilterValue = prefColumn ? prefColumn.filterValue : undefined;

  return (
    <Box>
      <Typography variant='h1' component='h1'>
        {title1}
      </Typography>
      <Box>
        <Tag>{ssg1.definition.nid_name}</Tag>
        <Tag tone='grey'>DPC {ssg1.definition.did}</Tag>
      </Box>
      {!(insight && insight.lead.length > 0) && (
        <Typography variant='body1' sx={{ color: tokens.body, fontSize: '0.92rem' }}>
          {description1}
        </Typography>
      )}
      {insight && <LeadBox id='point' title={`${insight.year}年度の要点`} lines={insight.lead} />}
      <Box marginTop='10px'>
        <DisDes tDis={tDis} ssg1={ssg1} did1={did1} />
      </Box>
      <Box marginTop='10px' marginBottom='10px'>
        <Accordion>
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            aria-controls='panel1-content'
            id='panel1-header'
            sx={{ justifyContent: 'flex-start' }}
          >
            {`・${ssg1.definition.dis}に含まれる病気名リスト`}
          </AccordionSummary>
          <AccordionDetails>{icdis}</AccordionDetails>
        </Accordion>
      </Box>

      <KpiRow items={kpiItems} />

      {chartData != [] && (
        <Box className='st-card' id='trend'>
          <Suiig
            ssg1={ssg1}
            graphList={graphList}
            graph={graph}
            setGraph={setGraph}
            dis_list1={dis_list1}
            chartData={chartData}
          />
          {insight && insight.trend && (
            <Box className='st-insight'>
              <LeadBox id='trend-point' as='h3' title={`推移の要点（${insight.trend.span}）`} lines={insight.trend.text} />
              <YearTable caption={`${insight.dis}の年度別の治療実績（全国）`} rows={insight.trend.rows} />
            </Box>
          )}
        </Box>
      )}

      <Box className='st-card' id='ranking'>
        <Typography variant='h2' component='h2'>
          {ssg1.definition.dis}の病院ランキング {year}
        </Typography>
        <div className='st-filterbar'>
          <Box sx={{ width: 170 }}>
            <Select
              placeholder={'年度を選択する'}
              filterOption={false}
              options={yearList}
              onChange={(e) => {
                setYear(e.value);
              }}
              isSearchable={false}
              aria-label='年度'
            />
          </Box>
          <label>
            都道府県
            {prefColumn ? prefColumn.render('Filter') : null}
          </label>
          <GlobalFilter
            preGlobalFilteredRows={preGlobalFilteredRows}
            globalFilter={state.globalFilter}
            setGlobalFilter={setGlobalFilter}
          />
          <span>左端のチェックでグラフに追加</span>
        </div>
        <Box sx={{ overflowX: 'auto' }} className={classes.retable}>
          <table
            {...getTableProps()}
            className={[classes.table1, classes.dpc1].join(' ')}
          >
            <thead>
              {headerGroups.map((headerGroup, index1) => {
                const { key: hgKey, ...hgProps } = headerGroup.getHeaderGroupProps();
                return (
                <tr key={'s' + index1} {...hgProps}>
                  {headerGroup.headers.map((column, index12) => {
                    const { key: _k1, ...sortProps } = column.getHeaderProps(column.getSortByToggleProps());
                    const { key: _k2, ...colProps } = column.getHeaderProps();
                    return (
                    <th
                      key={'t' + index12}
                      {...sortProps}
                      {...colProps}
                    >
                      {column.render('Header')}
                      <span>
                        {column.isSorted && !column.disableSortBy
                          ? column.isSortedDesc
                            ? ' 🔽'
                            : ' 🔼'
                          : ''}
                      </span>
                    </th>
                    );
                  })}
                </tr>
                );
              })}
            </thead>
            <tbody {...getTableBodyProps()} className={classes.tb}>
              {page.map((row, index2) => {
                prepareRow(row);
                const { key: rKey, ...rowProps } = row.getRowProps();
                return (
                  <tr key={'u' + index2} {...rowProps}>
                    {row.cells.map((cell, index3) => {
                      const { key: cKey, ...cellProps } = cell.getCellProps();
                      return (
                        <td
                          key={'v' + index3}
                          {...cellProps}
                        >
                          {index3 == 3 ? (
                            <Link prefetch={false} href={'/hospital/' + cell.value[1]}>
                              {cell.value[0]}
                            </Link>
                          ) : index3 == 1 && Number(cell.value) <= 3 ? (
                            <span className={'st-rank r' + cell.value}>{cell.render('Cell')}</span>
                          ) : (
                            cell.render('Cell')
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {/* Pagination */}
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1, mt: 2, mb: 2, flexWrap: 'wrap' }}>
            <Button variant='outlined' size='small' onClick={() => gotoPage(0)} disabled={!canPreviousPage}>
              {'<<'}
            </Button>
            <Button variant='outlined' size='small' onClick={() => previousPage()} disabled={!canPreviousPage}>
              {'<'}
            </Button>
            <Typography variant='body2' sx={{ mx: 1, color: '#333' }}>
              {pageIndex + 1} / {pageOptions.length} ページ
            </Typography>
            <Button variant='outlined' size='small' onClick={() => nextPage()} disabled={!canNextPage}>
              {'>'}
            </Button>
            <Button variant='outlined' size='small' onClick={() => gotoPage(pageCount - 1)} disabled={!canNextPage}>
              {'>>'}
            </Button>
          </Box>
        </Box>
        <Typography variant='caption' component='p' sx={{ color: tokens.sub }}>
          *各病院で件数が10件未満のものは集計されていません。
        </Typography>
        <Typography variant='caption' component='p' sx={{ color: tokens.sub }}>
          *各病院のDPC病床におけるデータのみの集計で、全体を反映していません。
        </Typography>
      </Box>

      {insight && insight.pref.rows.length > 0 && (
        <Box className='st-card' id='prefecture'>
          <Typography variant='h2'>
            {insight.dis}の都道府県別の治療実績 {insight.year}
          </Typography>
          <Box className='st-insight'>
            <LeadBox id='pref-point' as='h3' title={`地域の要点（${insight.year}年度）`} lines={insight.pref.text} />
            {insight.map && (
              <Box className='st-map'>
                <Box className='st-chips' role='group' aria-label='地図に表示する値'>
                  <button type='button' className={mapMode === 'per' ? 'on' : ''} onClick={() => setMapMode('per')}>
                    人口10万人あたり
                  </button>
                  <button type='button' className={mapMode === 'raw' ? 'on' : ''} onClick={() => setMapMode('raw')}>
                    件数（実数）
                  </button>
                </Box>
                <Pr2_map
                  key={mapMode}
                  ssg1={mapMode === 'raw' ? insight.mapRaw : insight.map}
                  isfetch={true}
                  marks={insight.map.def.tml.map((y) => ({ value: Number(y) }))}
                />
                <p className='st-note'>
                  {mapMode === 'raw'
                    ? '病院のある都道府県ごとに、掲載病院の治療実績を合計した値です。'
                    : '病院のある都道府県ごとに掲載病院の治療実績を合計し、人口10万人あたりに直した値です。ほかの都道府県から入院する人も含みます。'}
                </p>
              </Box>
            )}
            <Box sx={{ overflowX: 'auto' }}>
              <table className='st-mini st-pref'>
                <thead>
                  <tr>
                    <th>都道府県</th>
                    <th>掲載病院数</th>
                    <th>治療実績の合計（件）</th>
                    {insight.pref.hasPer && <th>人口10万人あたり（件）</th>}
                    <th className='name'>最も多い病院</th>
                    <th>件数</th>
                  </tr>
                </thead>
                <tbody>
                  {insight.pref.rows.map((p) => (
                    <tr key={p.pre}>
                      <td>
                        {p.page ? (
                          <Link prefetch={false} href={`/dpc/${did1}/${p.slug}`}>
                            {p.pre}
                          </Link>
                        ) : (
                          <button
                            type='button'
                            className='st-linkbtn'
                            onClick={() => {
                              if (prefColumn) prefColumn.setFilter(p.pre);
                              const el = document.getElementById('ranking');
                              if (el) el.scrollIntoView({ behavior: 'smooth' });
                            }}
                          >
                            {p.pre}
                          </button>
                        )}
                      </td>
                      <td>{fmtNum(p.hospitals)}</td>
                      <td>{fmtNum(p.total)}</td>
                      {insight.pref.hasPer && <td>{p.per == null ? '－' : p.per.toFixed(1)}</td>}
                      <td className='name'>
                        <Link prefetch={false} href={'/hospital/' + p.topId}>
                          {p.topName}
                        </Link>
                      </td>
                      <td>{fmtNum(p.topN)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Box>
            <p className='st-note'>
              {insight.pref.rows.some((p) => p.page)
                ? '都道府県名を押すと、その都道府県の病院ランキングのページを開きます。'
                : '都道府県名を押すと、上の病院ランキングをその都道府県で絞り込みます。'}
              合計は掲載病院（年10件以上）の分で、全国合計とは一致しません。
            </p>
          </Box>
        </Box>
      )}

      <Box className={['st-card', classes.retable].join(' ')} id='summary'>
        <Kihon ssg1={ssg1} summary={summary} />
      </Box>

      <DpcAbout perCapita={!!(insight && insight.map)} />

      <NextLinks
        groups={[
          {
            title: '同じ診断分類の病気',
            note: `${ssg1.definition.nid_name} ・ 全国の治療実績`,
            links: sameDept,
            more: { href: '/dpc', label: 'DPC病名一覧へ' },
          },
          {
            title: '都道府県でしぼる',
            note: `${ssg1.definition.dis}の病院ランキングを都道府県別に表示`,
            children: (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px', pb: 1.5 }}>
                {['', ...options1].map((p) => {
                  const on = (prefFilterValue || '') === p;
                  return (
                    <Box
                      component='button'
                      type='button'
                      key={p || 'all'}
                      onClick={() => filterByPref(p)}
                      sx={{
                        border: 0,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontSize: 12.8,
                        borderRadius: '99px',
                        px: '11px',
                        py: '3px',
                        bgcolor: on ? tokens.primary : tokens.bg,
                        color: on ? '#fff' : tokens.body,
                        fontWeight: on ? 600 : 400,
                      }}
                    >
                      {p || '全国'}
                    </Box>
                  );
                })}
              </Box>
            ),
          },
          {
            title: 'よく見られている病気',
            note: 'アクセスの多い病院ランキング',
            links: popular,
            more: { href: '/dpc/alternative', label: '病気名一覧へ' },
          },
        ]}
      />

      <Search_dpc />
    </Box>
  );
};

export default App;

// eslint-disable-next-line react/display-name
const Suiig = memo((props) => {
  ////////////
  const CustomTooltip2 = (prps2) => {
    const payload = prps2.payload;
    const label = prps2.label;

    if (prps2.active && payload && payload.length) {
      return (
        <>
          <div>
            <Box
              sx={{
                backgroundColor: 'white',
                opacity: '0.9',
                padding: '5px 10px 5px 10px',
              }}
            >
              <Typography style={{ fontSize: '14px', color: 'dimgrey' }}>
                {label} {props.ssg1.definition.dis}
              </Typography>
              <table className={classes.tiptable} style={{ fontSize: '14px' }}>
                <thead>
                  <tr>
                    <th>病気名</th>
                    <th>{props.graph.label}</th>
                  </tr>
                </thead>
                <tbody>
                  {payload.map((v, i) => {
                    return (
                      <React.Fragment key={'t' + i}>
                        <tr>
                          <td>
                            <Surface width={10} height={10}>
                              <Symbols
                                cx={5}
                                cy={5}
                                type='circle'
                                size={50}
                                fill={payload[i].color}
                              />
                            </Surface>
                            {payload[i].dataKey}
                          </td>
                          <td style={{ color: payload[i].color }}>
                            {payload[i].value}
                            {props.graph.unit}
                          </td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </Box>
          </div>
        </>
      );
    }

    return null;
  };
  /////////////

  return (
    <Box>
      <Typography variant='h2' component='h2'>
        {props.ssg1.definition.dis}の治療実績・手術件数・在院日数の推移グラフ
      </Typography>
      <Box sx={{ maxWidth: '400px' }} paddingBottom={2}>
        <Select
          defaultValue={props.graphList[1]}
          filterOption={false}
          options={props.graphList}
          onChange={(e) => {
            props.setGraph(e);
          }}
          isSearchable={false}
          id='selectbox3'
          instanceId='selectbox3'
        />
      </Box>
      <ResponsiveContainer height={400}>
        <LineChart
          width={600}
          height={400}
          data={props.chartData}
          margin={{
            top: 5,
            right: 5,
            left: -50,
            bottom: 5,
          }}
        >
          {props.dis_list1.map((v3, i3) => {
            return (
              <Line
                connectNulls
                type='monotone'
                dataKey={v3}
                stroke={palette1[i3 % 100]}
                dot={{ r: 0 }}
                key={'l' + i3}
              />
            );
          })}
          <XAxis dataKey='year' tick={{ fontSize: 12 }} />
          <YAxis
            domain={['auto', 'auto']}
            tickMargin={0}
            tick={{ fontSize: 12, dx: 43, dy: -7, width: 0 }}
            orientation='left'
            tickFormatter={(tick) => {
              if (tick >= 1000 && tick < 1000000) return Number(tick.toPrecision(3)) / 1000 + 'K';
              else if (tick >= 1000000 && tick < 1000000000)
                return Number(tick.toPrecision(3)) / 1000000 + 'M';
              else if (tick >= 1000000000) return Number(tick.toPrecision(3)) / 1000000000 + 'B';
              else return tick;
            }}
            reversed={props.graph.rev}
          />
          <Tooltip content={CustomTooltip2} wrapperStyle={{ zIndex: 1000 }} />
          <Legend
            align='left'
            wrapperStyle={{ paddingLeft: '50px' }}
            formatter={(value, entry, index) => <span className='text-color-class'>{value}</span>}
          />
        </LineChart>
      </ResponsiveContainer>
    </Box>
  );
});

// eslint-disable-next-line react/display-name
const Kihon = memo((props) => {
  return (
    <>
      <Typography variant='h2' component='h2'>
        {props.ssg1.definition.dis}の手術分類別の治療実績と在院日数 {props.summary.definition.tim}
      </Typography>
      <Typography variant='body1'>診断分類：{props.ssg1.definition.nid_name}</Typography>
      <table className={classes.table2}>
        <thead>
          <tr>
            <th>手術分類</th>
            <th>治療実績 (件)</th>
            <th>在院日数 (日)</th>
          </tr>
        </thead>
        <tbody>
          {props.summary.summary.map((s, i1) => {
            return (
              <tr key={'t' + i1}>
                <td>{s.手術分類}</td>
                <td>{s.件数}</td>
                <td>{s.在院日数}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
});
