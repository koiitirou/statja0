# 参考: 以前 Mac で使っていた市区町村データ作成用の R スクリプト（そのままでは動かない）。
# 今の更新は同じフォルダの Python（update.py）で行う。計算の手順を確かめるための控え。
# e-Stat のアプリケーションID は「（ESTAT_APP_ID）」に置き換えてある。myfunction1.R・titles_df.tsv などは残っていない。
#cit.R
#########
#########
##面積解析
#library(kuniezu)
library(reactablefmtr)
library(sf)
library(ggplot2)
library(leaflet)
library(htmlwidgets)
library(plotly)
library(NipponMap)
library(tidyverse)
library(ggthemes)
library(RColorBrewer)
library(parallel)
library(reactable)

 options(mc.cores=2L)
 options(scipen=999)
dir <- Sys.getenv("STAT_BASE_DIR", "~/Dropbox/stat/")
options(timeout=1000)

setwd(dir)

options(stringsAsFactors=FALSE)
pr2_dir <- paste0(dir, "cit/")
###function
formatt <- function(x){format(x, big.mark=",", scientific=F)}


###統計表情報取得 getSimpleStatsList?で全リスト
al1 <- 'http://api.e-stat.go.jp/rest/3.0/app/getSimpleStatsList?appId=（ESTAT_APP_ID）&lang=J'
al3 <-unlist(strsplit(gsub("http:__", "", gsub("/", "_", strsplit(al1, "?", fixed=T)[[1]][1])), "_", fixed=T))
al3Dir <- paste0(pr2_dir, al3[length(al3)], "/")
if(!file.exists(al3Dir)){
    dir.create(al3Dir)
}
al3File <- paste0(al3Dir, al3[length(al3)])
if(file.exists(al3File )){
  al2 <- readLines(al3File)
}else{
  al2 <- readLines(al1) #utf8 for mac windowsはencoding=UTF-8
}
write(al2, al3File)

al6 <- lapply(al2[1:20], function(x) unlist(strsplit(x, '\",\"', fixed = T))) 
al4 <- unlist(lapply(al2, function(x) length(unlist(strsplit(x, '\",\"',  fixed = T)))) ) 
al4Max <- max(al4)
al5 <- which( al4 == al4Max )[1]
alCol <- gsub('\"', '', unlist(strsplit(al2[al5], '\",\"', fixed = T)), fixed = T)

al9 <- lapply(al2[(al5+1):length(al2)], function(x){
    x1 <- gsub('\"', '', unlist(strsplit(x, '\",\"', fixed = T)), fixed = T)
    return(x1)
  })
al10 <- do.call(rbind.data.frame, al9)
colnames(al10) <- alCol 

alDfFile <- paste0(al3Dir, al3[length(al3)], '.txt')
write.table(al10, alDfFile, quote=T, row.names=F, col.names=T, sep="\t")

#######################category 1
blList <- c(sprintf("%02d", 2:16), '99')
for(h in 1:length(blList)){
  print(h)
  al0 <- blList[h]
  al1 <- paste0('http://api.e-stat.go.jp/rest/3.0/app/getSimpleStatsList?appId=（ESTAT_APP_ID）&lang=J&statsField=', al0 )
  #al1 <- 'http://api.e-stat.go.jp/rest/3.0/app/getSimpleStatsList?appId=（ESTAT_APP_ID）&lang=J'
  al3 <-unlist(strsplit(gsub("http:__", "", gsub("/", "_", strsplit(al1, "?", fixed=T)[[1]][1])), "_", fixed=T))
  al3Dir <- paste0(pr2_dir, al3[length(al3)], "/")
  if(!file.exists(al3Dir)){
      dir.create(al3Dir)
  }
    al3File <- paste0(al3Dir, al3[length(al3)], al0)
  if(file.exists(al3File )){
   al2 <- readLines(al3File)
  }else{
    al2 <- readLines(al1) #utf8 for mac windowsはencoding=UTF-8
  }
  write(al2, al3File)

  #al6 <- lapply(al2[1:20], function(x) unlist(strsplit(x, '\",\"', fixed = T))) 
  al4 <- unlist(lapply(al2, function(x) length(unlist(strsplit(x, '\",\"',  fixed = T)))) ) 
  al4Max <- max(al4)
  al5 <- which( al4 == al4Max )[1]
  alCol <- gsub('\"', '', unlist(strsplit(al2[al5], '\",\"', fixed = T)), fixed = T)


  al9 <- lapply(al2[(al5+1):length(al2)], function(x){
      x1 <- gsub('\"', '', unlist(strsplit(x, '\",\"', fixed = T)), fixed = T)
      return(x1)
    })
  al10 <- do.call(rbind.data.frame, al9)
  colnames(al10) <- alCol 

  alDfFile <- paste0(al3Dir, al3[length(al3)], al0, '.txt')
  write.table(al10, alDfFile, quote=F, row.names=F, col.names=F, sep="\t")

}

############
############GETDATA to table json, 
library(reactablefmtr)
library(sf)
library(ggplot2)
library(leaflet)
library(htmlwidgets)
library(plotly)
library(NipponMap)
library(tidyverse)
library(ggthemes)
library(RColorBrewer)
library(parallel)
library(reactable)
library(jsonlite)
library(stringi)
library(formattable)
library(RColorBrewer)
library(randomcoloR)
source("myfunction1.R")
set.seed(2)

n <- 1000
palette <- c(distinctColorPalette(n), distinctColorPalette(n))
pie(rep(1, n), col=palette)
options(mc.cores=2L)
options(scipen=999)
dir <- Sys.getenv("STAT_BASE_DIR", "~/Dropbox/stat/")
options(timeout=1000)

setwd(dir)

options(stringsAsFactors=FALSE)
pr2_dir <- paste0(dir, "cit/")
dir.create(pr2_dir)
data_link_dir <- paste0(pr2_dir, "link/")
dir.create(data_link_dir)
data_link2_dir <- paste0(pr2_dir, "link2/")
dir.create(data_link2.dir)
data_link.dir <- paste0(pr2_dir, "link/")
dir.create(data_link.dir)
data_logo_dir <- paste0(pr2_dir, 'logo/')
dir.create(data_logo_dir)
data.url1.dir <- paste0(pr2_dir,  "catno/" )
dir.create(data.url1.dir)
data_pr2json_dir <- paste0(pr2_dir, "pr2json/" )
dir.create(data_pr2json_dir)
pr2json2_dir <- paste0(pr2_dir, 'citjson2/')
dir.create(pr2json2_dir)
cats1 <- fromJSON(paste0(Sys.getenv("STATJA_REPO_DIR", "~/nextjs/statja1/"), 'components/category1.json'))

###function
formatt <- function(x){format(x, big.mark=",", scientific=F)}
format2 <- function(x, y){
  if(y >= 1000){
    return(round(x))
  }else{
    return(signif(x, digits = 3))
  }
}
plusminus <- function(x){
  x1 <- as.numeric(x)
  if(is.na(x1)){
    return('ne1')
  }else if(x1 > 0){
    return('pl1')
  }else if (x1 < 0){
    return('mi1')
  }else{
    return('ne1')
  }
}
plusminus_pre <- function(x){
  x1 <- as.numeric(x)
  if(is.na(x1)){
    return('')
  }else if(x1 > 0){
    return('+')
  }else{
    return('')
  }
}
dir.create2 <- function(x){
  lapply(x, dir.create)
}
write2 <- function(x,y){
  lapply(y, function(y1) {
    write(x, y1)
    })
}
al1 <- 'http://api.e-stat.go.jp/rest/3.0/app/getSimpleStatsList?appId=（ESTAT_APP_ID）&lang=J'
al3 <-unlist(strsplit(gsub("http:__", "", gsub("/", "_", strsplit(al1, "?", fixed=T)[[1]][1])), "_", fixed=T))
al3Dir <- paste0(pr2_dir, al3[length(al3)], "/")
if(!file.exists(al3Dir)){
    dir.create(al3Dir)
}
alDfFile <- paste0(al3Dir, al3[length(al3)], '.txt')
clDf <- read.table(alDfFile, sep= "\t", header =T, colClasses = c(rep("character", 35)))

mainCat <- unique(clDf$MAIN_CATEGORY_CODE)
mainCat_name <- unique(clDf$MAIN_CATEGORY)
##################
for(f in 1:length(mainCat)){  ######f
  f <- 9  ##その他 
  mainCatThis <- mainCat[f]
  f1 <- clDf[clDf$MAIN_CATEGORY_CODE == mainCatThis, ]
  f1 <- subset(f1, f1$TABULATION_CATEGORY == '市区町村データ' & grepl('廃置分合処理済', f1$TABULATION_SUB_CATEGORY1))
  NO1_raw <- f1$TABLE_INF
  names(NO1_raw) <- f1$TITLE
  NO1 <- unique(NO1_raw)
  names(NO1) <- unlist(lapply(NO1, function(x) { return(names(NO1_raw)[grep(x, NO1_raw)[1]] ) } ))

  mainCatThisDir <- paste0(al3Dir, mainCatThis, "/")
  dir.create(mainCatThisDir)
  this_mainCat_name <- mainCat_name[f]
  NO1_name <- unique(f1$TITLE)

  ###################################
  for(g in 1:length(NO1)){   #######g
  #g <- 1
  #g <- 2
  #g <- 1 14 北海道 札幌市 25 38 北海道 札幌市  49
  #for(g in c(3,27,40,51))){
  #for(g in c(2,26,1,25,3,27,4,28,5,29,6,30,7,31,8,32,9,33,10,34,11,35,12,36) ){  #人口、面積、経済, 行政, 教育
  #for(g in c(9,33,10,34,11,35,12,36) ){
  #for(g in c(3, 27)){  #economy
  #for(g in c(6,30,7,31,8,32,9,33,10,34,11,35,12,36)){  #land
  #for(g in c(3,27, 5,29)){ 
  #areas <- c()
  #for(g in c(5,29 )){
  #g <- 31
  #get_new <- F
  get_new <- T
    source("myfunction1.R")
    title_df1 <- read.table(paste0(dir, "titles_df.tsv"),sep="\t", fill=T, header=T)
    NO1_df1 <- read.table(paste0(dir, "NO1_df.tsv"),sep="\t", fill=T, header=T, colClasses=rep('character', 3))

    NO1This <- NO1[g]
    NO1ThisDir <- paste0(mainCatThisDir, NO1This, "/")
    dir.create(NO1ThisDir)
    this_NO1_name <- f1$TITLE[which(grepl(NO1This, f1$TABLE_INF))[1]]
    if(any(grepl(this_NO1_name, NO1_df1$raw))){
      this_NO1_name_convert <- NO1_df1$con[which(grepl(this_NO1_name, NO1_df1$raw))[1]]
    }else{
      this_NO1_name_convert <- this_NO1_name[1]
    }

    url1 <- paste0("http://api.e-stat.go.jp/rest/3.0/app/getSimpleStatsData?appId=（ESTAT_APP_ID）&lang=J&statsDataId=",NO1This, "&metaGetFlg=Y&cntGetFlg=N&explanationGetFlg=Y&annotationGetFlg=Y&sectionHeaderFlg=1&replaceSpChars=0")
    next_exist <- TRUE
    y1 <- c()
    st1 <- TRUE
    url.file <- paste0(data.url1.dir, mainCatThis, '_', NO1This,  ".txt")
    if(file.exists(url.file) & !get_new){
             url1 <- url.file
    }
    while(next_exist){
          y1_raw <- readLines(url1) #utf8
          if(any(grepl('NEXT_KEY', y1_raw[1:100])) & get_new){
            next_key1 <- y1_raw[which(grepl('NEXT_KEY', y1_raw[1:100]))]
            next_key2 <- unlist(strsplit(next_key1, ',', fixed = T) )
            next_key3 <- gsub('\"', '', next_key2[length(next_key2)])
            url1 <- paste0("http://api.e-stat.go.jp/rest/3.0/app/getSimpleStatsData?appId=（ESTAT_APP_ID）&lang=J&statsDataId=",NO1This, "&metaGetFlg=Y&cntGetFlg=N&explanationGetFlg=Y&annotationGetFlg=Y&sectionHeaderFlg=1&replaceSpChars=0&startPosition=", next_key3)
          }else{
            next_exist = FALSE
          }
          y3_raw  <- which(grepl('tab_code', y1_raw))
          if(st1){
            y1 <- y1_raw[(y3_raw):length(y1_raw)]
          }else{
            y1 <- c(y1, y1_raw[(y3_raw+1):length(y1_raw)])
          }
          st1 <- FALSE
    }
    if(get_new){
     write(y1, url.file)
    }

    ############
    url_meta1 <- paste0('http://api.e-stat.go.jp/rest/3.0/app/getSimpleMetaInfo?appId=（ESTAT_APP_ID）&lang=J&statsDataId=', NO1This, '&explanationGetFlg=Y')    
    url_meta.file <- paste0(data.url1.dir, mainCatThis, '_', NO1This,   "_meta.txt")
    if(file.exists(url_meta.file) & !get_new){
      url_meta1 <- url_meta.file
    }
    y_meta1 <- readLines(url_meta1) #utf8
    y_meta_raw1  <- which(grepl('CLASS_EXPLANATION', y_meta1[1:100]))
    if(get_new){
      write(y_meta1, url_meta.file)
    }
###################
    x1 <- read.table(url.file, sep=',', fill=T, header=T)
    colnames(x1)[1:8] <- c('tab_code', 'tab_jp', 'cat01_code', 'cat01_jp', 'area_code', 'area_jp', 'time_code', 'time_jp')
       
    x1$cat01_code <- gsub("#", "", x1$cat01_code)
    x1$cat01_jp <- gsub("#", "", x1$cat01_jp)
   
    cat1 <- unique(x1$cat01_code)
    cat_name1 <- unique(x1$cat01_jp)
    time1 <- sort(unique(x1$time_code))
    area1 <- unique(x1$area_code)

    ###meta
    x_meta1 <- read.table(url_meta.file, sep=',', fill=T, skip=(y_meta_raw1-1), header=T)

    ##############Definition
    td_lt <- c ("全国", "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県")

    td_et <- c("Zenkoku",  "Hokkaido",  "Aomori",    "Iwate",     "Miyagi",    "Akita",   "Yamagata",  "Fukushima", "Ibaraki",   "Tochigi",   "Gunma",  "Saitama",   "Chiba",     "Tokyo",     "Kanagawa",  "Niigata", "Toyama",    "Ishikawa",  "Fukui",     "Yamanashi", "Nagano",  "Gifu",      "Shizuoka",  "Aichi",     "Mie",       "Shiga",   "Kyoto",     "Osaka",     "Hyogo",     "Nara",      "Wakayama", "Tottori",   "Shimane",   "Okayama",   "Hiroshima", "Yamaguchi", "Tokushima", "Kagawa",    "Ehime",     "Kochi",     "Fukuoka", "Saga",   "Nagasaki",  "Kumamoto",  "Oita",      "Miyazaki", "Kagoshima", "Okinawa")
    td_ft <- c(0)
    td_nm <- sprintf("%02d", 0:47)
    td_sq <- paste0('s', td_nm)
    td_df1 <- cbind(as.data.frame(td_nm), td_lt, td_et, td_sq)
    colnames(td_df1) <- c("jiscode", "td_name", "td_et", 'td_sq')
    td_df1$short_name <- unlist(lapply(td_lt, function(x) {
        if(x == '全国' || x == '北海道'){
          return(x)
        }else{
          return(substring(x, 1, nchar(x)-1 ))
        }
      }))
    td_df1$color <- palette[1:nrow(td_df1)]
    lg1 <- list.files("./logo")
    logo_copy <- FALSE
    #logo_copy <- TRUE
    if(logo_copy){
      for(i in 1:length(lg1)){
        th_lg1 <- lg1[i]
        th_nm1 <- unlist(strsplit(th_lg1, "_"))[1]
        th_sq <- td_df1$td_sq[which(tolower(td_df1$td_et) == th_nm1)]
        file.copy(paste0(dir, "logo/", th_lg1), paste0(data_logo_dir, th_sq, ".png"))
      }
    }
    ######logo files copy

    ##############prefecture definition json
    td_df2 <- td_df1[which(td_df1$td_sq != 's00' ), ]
    td_df2$color <- palette[1:nrow(td_df2)]

    td_df2$region <- rep(NA, nrow(td_df2))
    rr1 <- c('北海道・東北', '関東', '中部','関西', '中国・四国', '九州・沖縄')
    rr1_num <- list(1:7, 8:14, 15:23, 24:30, 31:39, 40:47)
    for(i in 1:length(rr1)){
       td_df2$region[rr1_num[[i]]] <- rr1[i]
    }
    ##############prefecture definition json
    prefecture_list1 <- NULL
    for(i in 1:nrow(td_df2)){
      th_td_df2 <- td_df2[i,]
      prefecture_list0 <- NULL
      for(j in 1:ncol(th_td_df2)){
        prefecture_list0 <- append(prefecture_list0,  list(as.character(th_td_df2[, j])))
      }
      names(prefecture_list0) <- colnames(th_td_df2)
      prefecture_list1 <- append(prefecture_list1, list(prefecture_list0))
    }
    names(prefecture_list1) <- td_df2$td_sq[1:nrow(td_df2)]

    # ######
    # link_list1 <- list(NULL)
    # link_list1_name <- c()
    # #areas <- c(areas, length(unique(x1$area_jp)))
    # #}
    # link_skip_file <- paste0(paste0(Sys.getenv("STATJA_REPO_DIR", "~/nextjs/statja1/"), 'public/comp/uniq/link_mod/'), this_NO1_name_convert, '.json' )
    # link_skip_str <- c()
    # if(file.exists(link_skip_file)){
    #   link_skip_jsn2 <- fromJSON(txt=link_skip_file)
    #   for(i in length(link_skip_jsn2$categories)){
    #     jss1 <- link_skip_jsn2$categories[[i]]
    #     for(j in 1:length(jss1$items)){
    #       jss2 <- jss1$items[[j]]
    #       if(jss2$show == 'F'){
    #         print(jss2$url)
    #         link_skip_str <- c(link_skip_str, jss2$url)
    #       }
    #     }
    #   }
    # }
    #########
    #this_sub1 <- unlist(strsplit(f2[which((f2$NO) == NO1This), ]$TABULATION_SUB_CATEGORY1, '（', fixed=T))[1]
    for(i in 1:length(cat1)){
      #i <- 1
      this_cat1 <- cat1[i]
      this_df1 <- x1[which(x1$cat01_code == this_cat1),] 
      #if(length(unique(this_df1$area_jp)) < 10 || length(unique(this_df1$area_jp)) >= 50) next
      if(length(unique(this_df1$area_jp)) < 10 ) next
      thisTime1 <- sort(unique(this_df1$time_code))
      #####
      title2 <- unlist(strsplit(this_df1$cat01_jp[1], "_"))
      title3 <- title_link <- title_txt <-  title2[length(title2)]
      ####title convert
      istitle_convert <- title3 == title_df1$raw
      if(any(istitle_convert) && nchar(title_df1$link[which(istitle_convert)])!=0 ){
        title_link <- as.character(title_df1$link[which(istitle_convert)])
      }
      if(any(istitle_convert) && nchar(title_df1$txt[which(istitle_convert)])!=0 ){
        title_txt <- as.character(title_df1$txt[which(istitle_convert)])
      }

      ####link list
      print(this_cat1)
      # this_link_list1 <- list(this_cat1)
      # names(this_link_list1) <- title_link
      # if(i == 1 || length(link_list1[[1]]) == 0 ){
      #   link_list1 <- this_link_list1
      #   link_list1_name <- title3
      # }else{
      #   link_list1 <- append(link_list1, this_link_list1)
      #   link_list1_name <- c(link_list1_name, title3)    
      # }

      ###skip if time < 2015 or link file show = F
      thisTime1_link <- as.numeric(unlist(lapply(thisTime1, function(x) {substring(x, 1,4)})))
      #skip_bool <- (any(link_skip_str %in% this_cat1) || ((max(thisTime1_link) < 2015 & (g!=2 & g!= 3 & g!= 5 & g!=26 & g!=27 & g!=29)  ) ) ) 
      # skip_bool <- (any(link_skip_str %in% this_cat1) )
      # if(i == 1){skip_bool <- F} ##iが1でskipすると厳しい
      # #####nested link
      # if(skip_bool){show1 <- 'F'}else{ show1 <- 'T'}
      #print(show1)
      # ll3 <- list('総数', 'A1101', '総数', '総数', show1)
      # names(ll3) <- c('name3', 'url', 'name_txt', 'name_full', 'show')
      # ll2 <- list('総人口', '総人口')
      # ll2['items'] <- list(list(ll3))
      # names(ll2) <- c('name2', 'name2_c', 'items')
      # ll1 <- list('人口')
      # names(ll1) <- 'name1'
      # ll1['categories'] <- list(list(ll2))
      # names(ll1) <- c('name1', 'categories')
      # ll0 <- list(ll1)
      # #toJSON(ll0, auto_unbox = TRUE, pretty= TRUE )

      # if(i == 1){
      #   lm1 <- ll0
      #   lm1[[1]][[2]][[1]]$name2 <- title_link
      #   lm1[[1]][[2]][[1]]$items[[1]]$name3 <- title_link
      #   lm1[[1]][[2]][[1]]$items[[1]]$url <- this_cat1
      #   lm1[[1]][[2]][[1]]$items[[1]]$name_txt <- title_txt
      #   lm1[[1]][[2]][[1]]$items[[1]]$name_full <- title3
      # }else{
      #   if(nchar(this_cat1) <= 100){ ##nested
      #       lm2 <- ll2 
      #       lm2$name2 <- ''
      #       lm2$name2_c <- title_link
      #       lm2$items[[1]]$name3 <- title_link
      #       lm2$items[[1]]$url <- this_cat1
      #       lm2$items[[1]]$name_txt <- title_txt
      #       lm2$items[[1]]$name_full <- title3
      #       lm1[[1]][[2]][[length(lm1[[1]][[2]])+1]] <- lm2   
      #     }else{
      #       lm3 <- ll3
      #       lm3$name3 <- title_link
      #       lm3$url <- this_cat1
      #       lm3$name_txt <- title_txt
      #       lm3$name_full <- title3
      #       lm1[[1]][[2]][[length(lm1[[1]][[2]])]][[3]][[ length(lm1[[1]][[2]][[length(lm1[[1]][[2]])]][[3]]) + 1 ]] <- lm3
      #     }
      # }
      # if(skip_bool) next
      #################j def
      # tsv_col <-  c('State', title3, '順位', '平均との差', '中央値との差', '年度', '割合' )
      # csv_col <-  c('State', 'val', 'short_name', '順位', '平均との差', '中央値との差', '年度', '割合', 'full_name', '前年差', '前年比')
      this_metainfo <- ''
      if(any(grepl(this_cat1, x_meta1$CLASS_CODE)) ){
        this_metainfo <- x_meta1$CLASS_EXPLANATION[which(grepl(this_cat1, x_meta1$CLASS_CODE) ) [1]]
      }
      if(is.na(this_metainfo)){this_metainfo <- ''}
      #########################
      notZenkoku2 <- which(!this_df1$area_code == "0")
      value_all_max <- max(as.numeric(this_df1[notZenkoku2, 'value'] ), na.rm= T )
      value_all_min <- min(as.numeric(this_df1[notZenkoku2, 'value'] ), na.rm= T )

      time4_list0 <- substring(unique(thisTime1), 1,4)
      time4_list  <- c()
      int_ls2 <- NULL
      this_df1Time1List <- NULL
      tab_ls3 <- NULL
      val_ls3 <- NULL
      lin_ls3 <- NULL
      thisTime3 <- c()
      if(length(thisTime1) > 9){
        tt1 <- thisTime1[1:(length(thisTime1)-3)]
        tt2 <- thisTime1[(length(thisTime1)-2):length(thisTime1)]
        thisTime3 <- c( tt1[ c(1, (( 1:((length(tt1)-1)%/%5) )*5 +1)) ], tt2 )
      }else{
          thisTime3 <- thisTime1
      }
      #############################################
        for(j in 1:length(thisTime3)){######forj
          #j <- 1
          #j <- 2
          thisTime2 <- thisTime3[j]
          this_df1Time1 <- this_df1[which(this_df1$time_code == thisTime2),] 
             if(all(is.na(as.numeric(this_df1Time1$value)))) next
             if(length(unique(this_df1Time1$area_jp)) < 10) next
          
          # dl1 <- this_df1Time1$area_code
          # dl2 <- sort(unlist(lapply(dl1, function(x){
          #   return(substring(sprintf('%05d', as.numeric(x)), 1,2 ))
          #   })))
          ###unique data
          this_df1Time1$jiscode <- as.character(this_df1Time1$area_code)
          this_df1Time1$chrcode <- sprintf('%05d', as.numeric(this_df1Time1$area_code))
          this_df1Time1$shicode <- substring(this_df1Time1$chrcode, 3,5)
          this_df1Time1$shiname <- unlist(lapply(this_df1Time1$area_jp, function(x) {
              y <- unlist(strsplit(x, ' '))
              return(paste0(y[2:length(y)], collapse = ' '))
            }))
          #print(length((this_df1Time1$chrcode)))
          #}
          this_df1Time1$precode <- unlist(lapply(this_df1Time1$jiscode, function(x) {
              return(substring(sprintf('%05d', as.numeric(x)), 1,2 ))
            })    )      
          dl3 <- unlist(lapply(this_df1Time1$jiscode, function(x) {
            return(grep(x, this_df1Time1$jiscode)[1])
            }))
          this_df1Time1 <- this_df1Time1[dl3, ]
          ###merge data
          td_mer1 <- as.data.frame(matrix(nrow = nrow(this_df1Time1), ncol = ncol(td_df1) ))
          colnames(td_mer1) <- colnames(td_df1)
          for(k in 1:nrow(td_df1)){  
            t_td <- td_df1[k, ]
              if(!any(grepl(t_td$jiscode, this_df1Time1$precode))) next
            for(l in 1:ncol(td_mer1)){
              td_mer1[which(this_df1Time1$precode == t_td$jiscode), l] <- t_td[,l]
            }
          }

          # el0 <- which(td_df1$jiscode %in% this_df1Time1$precode)
          # td_df1Exist <- td_df1[el0, ]
          # el1 <- unlist(lapply(td_df1Exist$jiscode, function(x) {
          #    return(grep(x, this_df1Time1$precode))
          #   }))
          #this_df1Time2 <- cbind(this_df1Time1[el1, ], td_df1Exist[, c(2:ncol(td_df1Exist))])
          this_df1Time2 <- cbind(this_df1Time1, td_mer1)
          this_df1Time2 <- this_df1Time2[order(this_df1Time2$chrcode), ]
          #######area_proportion, all_proportion
          notZenkoku1 <- which(!this_df1Time2$jiscode == "00")
          value_max <- max(as.numeric(this_df1Time2[notZenkoku1, 'value'] ), na.rm= T )
          value_min <- min(as.numeric(this_df1Time2[notZenkoku1, 'value'] ), na.rm= T )
          this_df1Time2$value_max <- value_max
          this_df1Time2$value_min <- value_min
          this_df1Time2$value_all_max <- value_all_max
          this_df1Time2$value_all_min <- value_all_min
          # if( !is.na(as.numeric(this_df1Time2[grep('00', this_df1Time2$jiscode), 'value'] ) ) ){
          #   this_df1Time2$allPro <- round((as.numeric(this_df1Time2$value)/as.numeric(this_df1Time2[which(this_df1Time2$jiscode == "00"), "value"])*100), digits=2)
          # }else{
            value_sum <- sum(as.numeric(this_df1Time2[notZenkoku1, 'value'] ) , na.rm= T)
            this_df1Time2$allPro <- round((as.numeric(this_df1Time2$value)/value_sum*100), digits=4)   
          # }
          #if(value_min >= 0){
          #  this_df1Time2$areaPro <- round((as.numeric(this_df1Time2$value)/value_max*100), digits=2)   
          #}else{
            this_df1Time2$areaPro <- round(( (as.numeric(this_df1Time2$value) - value_all_min)/(value_all_max - value_all_min)*100), digits=2)              
          #}
          ####mean, median 
          naRep <- rep(NA, nrow(this_df1Time2))
          this_df1Time2$mean <- naRep
          this_df1Time2$median <- naRep
          this_df1Time2$mean[notZenkoku1] <- format2(mean(as.numeric(this_df1Time2$value[notZenkoku1]), na.rm=T), mean(as.numeric(this_df1Time2$value[notZenkoku1]), na.rm=T)[1] )
          this_df1Time2$median[notZenkoku1] <- format2(median(as.numeric(this_df1Time2$value[notZenkoku1]), na.rm=T), median(as.numeric(this_df1Time2$value[notZenkoku1]), na.rm=T)[1] )
          this_df1Time2$value <- as.numeric(this_df1Time2$value)
          this_df1Time2$mean_dif <- naRep
          this_df1Time2$median_dif <- naRep
          mean_value <-  this_df1Time2$mean[which(this_df1Time2$chrcode == '01100')]
          this_df1Time2$mean_dif[notZenkoku1] <- format2(this_df1Time2$value[notZenkoku1] - this_df1Time2$mean[notZenkoku1], mean_value )
          this_df1Time2$median_dif[notZenkoku1] <- format2(this_df1Time2$value[notZenkoku1] - this_df1Time2$median[notZenkoku1], mean_value)
          
          ####rank
          this_df1Time2$rank <- naRep
          this_df1Time2$rank[notZenkoku1] <- round(rank(-as.numeric(this_df1Time2$value[notZenkoku1]), ties.method='min') )
          ####logo
          # this_df1Time2$logo_url <- rep(NA, nrow(this_df1Time2))
          # this_df1Time2$logo_url <- lg1[unlist(lapply(this_df1Time2$td_et, function(x) {
          #     y1 <- grep(tolower(x), lg1 )
          #     if(length(y1) == 0){
          #       return(NA )
          #     }else{
          #       return(y1)
          #     }
          #   } ))]
          time4 <- substring(this_df1Time2$time_code[1], 1,4)
          time4_list <- c(time4_list, time4)
          this_df1Time2$time4  <- time4
          ####### Difference from before
          this_df1Time2$last_dif <- naRep
          this_df1Time2$last_pro <- naRep
          this_df1Time2$last_ran <- naRep
          if(j != 1){
            past_df1Time2 <- this_df1Time1List[[1]]
            past_df1Time2 <- past_df1Time2[which(past_df1Time2$chrcode %in% this_df1Time2$chrcode), ]
            if((nrow(past_df1Time2) != nrow(this_df1Time2))){
            #if(!all(past_df1Time2$chrcode == this_df1Time2$chrcode)){
              pmat1 <- as.data.frame(matrix(nrow=nrow(this_df1Time2), ncol = ncol(this_df1Time2)))
              colnames(pmat1) <- colnames(this_df1Time2)
              pmat1_index1 <- unlist(lapply(1:nrow(this_df1Time2), function(x) {
                  if(this_df1Time2$chrcode[x] %in% past_df1Time2$chrcode){
                    return(x)
                  }else{
                    return(NA)
                  }
                }))
              pmat1_index2 <- pmat1_index1[which(!is.na(pmat1_index1))]
              for(k in 1:ncol(pmat1)){
                pmat1[pmat1_index2,k] <- past_df1Time2[,k]
              }
              past_df1Time2 <- pmat1
            }
            past_df1Time2$value <- as.numeric(past_df1Time2$value)
            last_dif <- (this_df1Time2$value - past_df1Time2$value)
            last_ran <- (as.numeric(this_df1Time2$rank) - as.numeric(past_df1Time2$rank))
            if(!all(is.na(last_dif))){
                last_dif_mean <- mean(last_dif, na.rm=T)
                this_df1Time2$last_dif <- as.character(format2(last_dif, last_dif_mean))
                this_df1Time2$last_pro <- as.character(round(((last_dif)/past_df1Time2$value) * 100, digits = 2))
                this_df1Time2$last_ran <- as.character(last_ran)
            }
          }
          #######additional Definition
          this_df1Time2$color <- palette[1:nrow(this_df1Time2)]
          this_df1Time2$title <- title3
          this_df1Time2$title_full <- title3
          this_df1Time2$title_link <- title_link
          this_df1Time2$title_txt <- title_txt
          this_unit2 <- stri_trans_general(this_df1Time2$unit[1], "Fullwidth-Halfwidth")
          this_unit2 <- gsub("‐", '', this_unit2, fixed=T)
          this_df1Time2$unit2 <- this_unit2
          this_unit2 <- this_df1Time2$unit2[1]
          # if(!is.na(this_df1Time2$value[which(this_df1Time2$area_jp == '全国') ]) & value_max < this_df1Time2$value[which(this_df1Time2$area_jp == '全国')] ){
          #     add1 <- 'allPro'
          #     this_df1Time2$additional1 <- '割合'
          #     this_df1Time2$additionalUnit1 <- '%'
          #     this_df1Time2$footer1 <- paste(
          #         c(paste0('平均 ', comma(this_df1Time2$mean[which(this_df1Time2$jiscode == '01')], digits= 0), ' ', this_df1Time2$unit2[1] ),
          #         paste0('全国 ', comma(this_df1Time2$value[which(this_df1Time2$jiscode == '00') ], digits= 0), ' ', this_df1Time2$unit2[1] )),
          #        collapse= '<br>')
          #     this_df1Time2$sum1 <- paste0('全国では', comma(this_df1Time2$value[which(this_df1Time2$jiscode == '00') ], digits= 0), this_df1Time2$unit2[1], 'で、平均は', comma(this_df1Time2$mean[which(this_df1Time2$jiscode == '01')], digits= 0), this_df1Time2$unit2[1], 'です。')
          #     this_df1Time2$sv <- this_df1Time2$value[which(this_df1Time2$jiscode == '00') ]
          #   }else{
              add1 <- 'mean_dif'
              this_df1Time2$additional1 <- '平均との差'
              this_df1Time2$additionalUnit1 <- this_df1Time2$unit2
              this_df1Time2$footer1 <- paste0('平均 ', comma(this_df1Time2$mean[which(this_df1Time2$jiscode == '01')], digits= 0), ' ', this_df1Time2$unit2[1] )
              this_df1Time2$sum1 <- paste0('平均は', comma(this_df1Time2$mean[which(this_df1Time2$jiscode == '01')], digits= 0), this_df1Time2$unit2[1], 'です。')
              this_df1Time2$sv <- ''
          # }
          #################
          this_df1Time2$metainfo1 <- this_metainfo
          #######write Data
          tmpJs1 <-  list(NULL)
          ###NA to empty
          this_df1Time2[is.na(this_df1Time2) | this_df1Time2 == 'Inf' | this_df1Time2 == 'NaN'] <- ""
          this_df1TimePre <- this_df1Time2[notZenkoku1,]
          this_df1TimePre <- this_df1TimePre[order(as.numeric(this_df1TimePre$value), decreasing=T), ]
          this_df1TimePre$rank_id <- 1:nrow(this_df1TimePre)

          ################################
          tab_ls1 <- NULL
          map_ls2 <- NULL
          ######################make table and map
          ###############for k
          for(k in 1:nrow(this_df1TimePre)){
            ro1 <- this_df1TimePre[k, ]
            tab_ls0 <- list(
                r = ro1$rank,
                # p = ro1$td_sq,   #prefectureの対応jsonを作成!!!
                #p = list(ro1$td_name, ro1$chrcode), 
                # p = ro1$td_sq,
                s = list(ro1$chrcode, ro1$area_jp), 
                v = list(ro1$value, ro1$areaPro),
                # d = list(ro1$last_pro, plusminus(as.numeric(ro1$last_pro)), plusminus_pre(as.numeric(ro1$last_pro))),
                d = ro1$last_pro
                #f = ro1$last_dif,
                #n = ro1$last_ran
              )
            tab_ls1 <- append(tab_ls1, list(tab_ls0))
          }##############for k
          ####################
          tab_ls2 <- list(columns = list(
                            list(Header = '順位',    accessor = 'r'),
                            # list(Header = '都道府県', accessor = 'p'),
                            list(Header = '市区町村', accessor = 's'),
                            list(Header = this_df1TimePre$title_link[1], accessor = 'v'),
                            list(Header = '前年比',   accessor = 'd')
                          ),
                          data = tab_ls1      
            )
          #########################
          ############val make
          val_ls2 <- list(tm = time4,
                          sv = this_df1TimePre$sv[1],
                          me = this_df1TimePre$mean[1],
                          md = this_df1TimePre$median[1],
                          mx = this_df1TimePre$value_max[1],
                          mn = this_df1TimePre$value_min[1]
                          )
          ########################
          ############line make
          #####make timeSeries line
          # iszenkoku_na <- is.na(this_df1Time2$value[which(this_df1Time2$jiscode== '00')])
          #disable2File <- paste0(data.line.dir,'_definition', '.json')
          #write(disable2, disable2File)
          # if(iszenkoku_na){
              lin_ls2 <- unlist(lapply(c(as.numeric(this_df1Time2$time4[1]), as.numeric(this_df1Time2$mean[2]), as.numeric(this_df1Time2$value[notZenkoku1]) ), list ), recursive=F )
              names(lin_ls2) <- c('y','平均', this_df1Time2$area_jp[notZenkoku1]) 
              disable1 <- c('平均', this_df1TimePre$area_jp[4:nrow(this_df1TimePre)])
            # }else{
            #   lin_ls2 <- unlist(lapply(c(as.numeric(this_df1Time2$time4[1]), as.numeric(this_df1Time2$mean[2]), as.numeric(this_df1Time2$value) ), list ), recursive=F )
            #   names(lin_ls2) <- c('y', '平均', this_df1Time2$short_name) 
            #   disable1 <- c('平均', '全国', this_df1TimePre$short_name[4:nrow(this_df1TimePre)])
            # }
          #disable2<- toJSON(disable1, auto_unbox = TRUE, pretty= TRUE )

          ########################
          tab_ls3 <- append(tab_ls3, list(tab_ls2))
          val_ls3 <- append(val_ls3, list(val_ls2))
          lin_ls3 <- append(lin_ls3, list(lin_ls2))

          ########################
          this_df1Time1List <- append(list(this_df1Time2), this_df1Time1List)
          ##############################
        }  ############for j     
      #######################
      names(tab_ls3) <- names(val_ls3) <- time4_list
      #######################
      th_str1 <- substring(this_df1TimePre$cat01_code[1], 1, 1)
      th_link1 <- cats1$link[which(cats1$alpha == th_str1)]
      th_name1 <- cats1$name[which(cats1$alpha == th_str1)]
      nrow_pre <- nrow(this_df1TimePre)
      top3 <- c(1:3, (nrow_pre-2):nrow_pre)
      def_ls3 <- list(
          cat = this_df1TimePre$cat01_code[1],
          lnk = th_link1,
          nam = th_name1,
          tl1 = this_df1TimePre$title[1],
          tl2 = this_df1TimePre$title_full[1],
          tl3 = this_df1TimePre$title_link[1],
          tl4 = this_df1TimePre$title_txt[1],
          ut0 = this_df1TimePre$unit[1],
          ut1 = this_df1TimePre$unit2[1],
          ut2 = this_df1TimePre$additionalUnit1[1],
          ad2 = this_df1TimePre$additional1[1],
          vmx = this_df1TimePre$value_all_max[1],
          vmn = this_df1TimePre$value_all_min[1],
          sum = this_df1TimePre$sv[1],
          mea = this_df1TimePre$mean[1],
          med = this_df1TimePre$median[1],
          tml = time4_list,
          tmn = time4_list[1],
          tmx = time4_list[length(time4_list)],
          pre = this_df1TimePre$area_jp[top3],
          val = this_df1TimePre$value[top3],    
          img = this_df1TimePre$chrcode[top3],
          rnk = this_df1TimePre$rank[top3],
          lpr = this_df1TimePre$last_pro[top3],
          prc = unlist(lapply(this_df1TimePre$last_pro[top3], plusminus)),
          ran = this_df1TimePre$last_ran[top3]
        )
        ##########line color1
        # if(iszenkoku_na){
         # line_color1 <- lapply(palette[1:(nrow(this_df1Time2)) ], as.character)
         #  names(line_color1) <- c('平均', this_df1Time2$short_name[notZenkoku1])
        # }else{
          line_color1 <- lapply(palette[1:(nrow(this_df1Time2)+1) ], as.character)
          names(line_color1) <- c('平均', this_df1Time2$area_jp)     
        # }
        ##########write integ list
        line_list <- list(disable = disable1, color = line_color1, data = lin_ls3 ) 
        ##########shikutyouson list
        shi_ls0 <- NULL
        for(k in 1:nrow(this_df1Time2)){
          tsf1 <- this_df1Time2[k, ]
          shi_ls1 <- list(jis = tsf1$chrcode, jln = tsf1$area_jp, jsh = tsf1$shiname, tsq = tsf1$td_sq, lng = tsf1$td_name, col = tsf1$color )
          shi_ls0 <- append(shi_ls0, list(shi_ls1))
        }
        names(shi_ls0) <- this_df1Time2$chrcode

        #########################integrated list
        #int_list <- list(def=def_ls3, val = val_ls3, tab=tab_ls3, ref = prefecture_list1, lin=line_list)
        int_list <- list(def=def_ls3, val = val_ls3, tab=tab_ls3, ref = prefecture_list1, shi = shi_ls0) 
        #, lin=line_list)
        int_json <- toJSON(int_list, auto_unbox = TRUE, pretty= FALSE )
        int_file <- paste0(pr2json2_dir, this_cat1,  '_int.json')
        write(int_json, int_file) 

        #########################ssg list
        val_ls4 <- list(val_ls2); names(val_ls4) <- time4
        tab_ls4 <- list(tab_ls2); names(tab_ls4) <- time4
        ssg_list <- list(def=def_ls3, val = val_ls4, tab=tab_ls4, ref = prefecture_list1, shi = shi_ls0) 
        ssg_json <- toJSON(ssg_list, auto_unbox = TRUE, pretty= FALSE )
        ssg_file <- paste0(pr2json2_dir, this_cat1,  '_ssg.json')
        write(ssg_json, ssg_file) 

      ############################
    } ############ for i
###################
  } ###########  for g
##############################
}   ############ for f
##############################


###################
#######pr2_path.json make
library(reactablefmtr)
library(sf)
library(ggplot2)
library(leaflet)
library(htmlwidgets)
library(plotly)
library(NipponMap)
library(tidyverse)
library(ggthemes)
library(RColorBrewer)
library(parallel)
library(reactable)
library(jsonlite)
library(stringi)
library(formattable)
library(RColorBrewer)
source("myfunction1.R")
set.seed(2)
library(randomcoloR)
options(mc.cores=2L)
options(scipen=999)
dir <- Sys.getenv("STAT_BASE_DIR", "~/Dropbox/stat/")
options(timeout=1000)
setwd(dir)
options(stringsAsFactors=FALSE)
data_dir <- paste0(dir, "cit/")
dir.create(data_dir)
pr2json2_dir <- paste0(data_dir, 'citjson2/')
dir.create(pr2json_dir)
pr2cur_dir <- paste0(data_dir, 'citcur/')
dir.create(pr2cur_dir)
pr2info_dir <- paste0(data_dir, 'citinfo/')
dir.create(pr2info_dir)
pr2inf2_dir <- paste0(data_dir, 'citinf2/')
dir.create(pr2inf2_dir)
pr2_components <- paste0(data_dir, 'components/')
dir.create(pr2_components)
pr2_path_dir <- paste0(data_dir, 'components/cit_path/')
dir.create(pr2_path_dir)

td_lt <- c ("全国", "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県")
td_et <- c("Zenkoku",  "Hokkaido",  "Aomori",    "Iwate",     "Miyagi",    "Akita",   "Yamagata",  "Fukushima", "Ibaraki",   "Tochigi",   "Gunma",  "Saitama",   "Chiba",     "Tokyo",     "Kanagawa",  "Niigata", "Toyama",    "Ishikawa",  "Fukui",     "Yamanashi", "Nagano",  "Gifu",      "Shizuoka",  "Aichi",     "Mie",       "Shiga",   "Kyoto",     "Osaka",     "Hyogo",     "Nara",      "Wakayama", "Tottori",   "Shimane",   "Okayama",   "Hiroshima", "Yamaguchi", "Tokushima", "Kagawa",    "Ehime",     "Kochi",     "Fukuoka", "Saga",   "Nagasaki",  "Kumamoto",  "Oita",      "Miyazaki", "Kagoshima", "Okinawa")
td_ft <- c(0)
td_nm <- sprintf("%02d", 0:47)
td_sq <- paste0('s', td_nm)
td_df1 <- cbind(as.data.frame(td_nm), td_lt, td_et, td_sq)
td_df1$short_name <- unlist(lapply(td_lt, function(x) {
  if(x == '全国' || x == '北海道'){
    return(x)
  }else{
    return(substring(x, 1, nchar(x)-1 ))
  }
}))
td_df2 <- td_df1[which(td_df1$td_sq != 's00' ), ]

td_df2$region <- rep(NA, nrow(td_df2))
rr1 <- c('北海道・東北', '関東', '中部','関西', '中国・四国', '九州・沖縄')
rr1_num <- list(1:7, 8:14, 15:23, 24:30, 31:39, 40:47)
for(i in 1:length(rr1)){
   td_df2$region[rr1_num[[i]]] <- rr1[i]
}

cats1 <- fromJSON(paste0(Sys.getenv("STATJA_REPO_DIR", "~/nextjs/statja1/"), 'components/category1.json'))

sum_data1 <- c('A1101', 'A01201', 'A01101', 'A1304', 'A1305', 'A1306','A06601', 'A06602','A161001', 'A01601', 'A4103', 'A05204', 'A05101', 'A05201', 'A5301', 'A06202', 'A06205',　'A06301', 'A06302', 'A06304','A03401', 'A03402',
 'B1102', 'B01202', 'B4101', 'B4104', 'B4109',
 'C1111', 'C121101', 'C3101', 'C3107', 'C04605',
 'D110101', 'D2109', 'D310108', 'D02206',
 'E0110104', 'E0110105', 'E0110106', 'E9502',
 'F01102', 'F01301', 'F01503', 'F01201', 'F01202', 'F01203', 'F03101', 'F6501',
 'G4101', 'G6301', 'G7101',
 'H1100', 'H110202', 'H410302',
 'I1601', 'I1602', 'I910803',
 'J01101', 'J022011', 'J4004',
 'K04101', 'K04106', 'K06101',
 'L3110', 'L730202'
  )

sum_cat1 <- unique(unlist(lapply(sum_data1, function(x) {toupper(substring(x, 1,1)) })))

##############prefecture definition json
prefecture_list1 <- NULL
for(i in 1:nrow(td_df2)){
  th_td_df2 <- td_df2[i,]
  prefecture_list0 <- NULL
  for(j in 1:ncol(th_td_df2)){
    prefecture_list0 <- append(prefecture_list0,  list(as.character(th_td_df2[, j])))
  }
  names(prefecture_list0) <- colnames(th_td_df2)
  prefecture_list1 <- append(prefecture_list1, list(prefecture_list0))
}
names(prefecture_list1) <- td_df2$td_sq[1:nrow(td_df2)]
#########################
exist_files <- list.files(pr2json2_dir)
exist_cats  <- unlist(lapply(exist_files, function(x) {unlist(strsplit(x, '_'))[1]}))
exist_nots <- c()


###shi_ls0
t_files <- unlist(lapply(exist_files[which(grepl(cats1$alpha[1], exist_files) & grepl('_ssg', exist_files) )], function(x){unlist(strsplit(x, '_'))[1]}))
ttf1 <- fromJSON(paste0(pr2json2_dir, t_files[1], '_ssg.json'), simplifyVector = T)
shi_ls0 <- ttf1$shi

###city list
city_ls1 <- NULL
# for(h in 1:length(exist_files)){
  h <- 1
  t_file1 <- exist_files[h]
    # if(grepl('_int', t_file1)) next
  tct1 <- fromJSON(paste0(pr2json2_dir, t_file1), simplifyVector = T)
  tct2 <- tct1$shi
  city_ls1 <- tct2
#   tct2_name1 <- names(tct2)
#   tct2_name2 <- tct2_name1[which(!tct2_name1 %in% names(city_ls1))]
#    if(length(tct2_name2)==0) next
#    city_ls2 <- NULL
#   for(i in 1:length(tct2_name2)){
#     #i <- 1
#     t_name1 <- tct2_name2[i]
#     city_ls2 <- append(city_ls2, list(tct2[[t_name1]]))
#   }
#   names(city_ls2) <- tct2_name2
#   city_ls1 <- append(city_ls1, city_ls2)
# }

#########pr2_path.json
path_ls1 <- c1_ls1 <- c1_ls1_sub <- NULL
c2_names <- c()
sum_data2 <- c()
################################
for(h in 1:nrow(cats1)){###for h
  #h <- 1
  th_cats1 <- cats1$link[h]
  t_alpha <- cats1$alpha[h]
  t_files <- unlist(lapply(exist_files[which(grepl(t_alpha, exist_files) & grepl('_ssg', exist_files) )], function(x){unlist(strsplit(x, '_'))[1]}))
    if(length(t_files) == 0) next
  sum_data2 <- c(sum_data2, sum_data1[which(sum_data1 %in% t_files)])
  #######################################
  for(i in 1:length(t_files)){####### for i
    #i <- 1
    t_file1 <- t_files[i]
    tf1 <- fromJSON(paste0(pr2json2_dir, t_file1, '_ssg.json'), simplifyVector = T)
    path_ls0 <- list(params = list(city = t_file1, nm = tf1$def$tl1, c1 = t_alpha ))
    path_ls1 <- append(path_ls1, list(path_ls0))
    ######
  }###################################    i
  #####
  c2_names <- c(c2_names, t_alpha)
  c1_ls0 <- list(params = list(town =th_cats1, nam =cats1$name[h], url = t_files))
  c1_ls1 <- append(c1_ls1, list(c1_ls0))
  }#########
  ##########
names(c1_ls1) <- c2_names 
c1_ls1_cat <- list(list(params = list(town = 'category', nam = '主要', url = sum_data2)))
names(c1_ls1_cat) <- 'Z'
c1_ls2 <- append(c1_ls1_cat, c1_ls1)

#################
path_ls2 <- list(path = path_ls1, refs = c1_ls2, pref = city_ls1)
path_ls2_json <- toJSON(path_ls2, auto_unbox = TRUE, pretty= FALSE )
path_ls2_file <- paste0(pr2_path_dir, 'cit_path.json')
write(path_ls2_json, path_ls2_file)
##################################

###############################
#########category.json cur make
top3last1 <- c(1:3, 6)
#############################################
for(h in 1:length(path_ls2$refs)){ ####for h
  #h <- 1
  th_lsh <- path_ls2$refs[[h]]
  th_lnk <- th_lsh$params$town
  th_nam <- th_lsh$params$nam
  th_urli <- th_lsh$params$url
  cur_ls1 <- NULL
  for(i in 1:length(th_urli)){###for j
    #i <- 1
    th_urlj <- th_urli[i]
    th_ssg1 <- fromJSON(txt = paste0(pr2json2_dir, th_urlj, "_ssg.json"), simplifyVector = FALSE)
    th_data <- th_ssg1$tab[[1]]$data
    cur_ls2 <- list(u = th_urlj, 
                    y = th_ssg1$def$tmx, 
                    n = th_ssg1$def$ut2, 
                    d = th_ssg1$def$tl1,
                    #m = th_nm2,
                    #l = th_lnk,
                    #a = th_nam,
                    i = unlist(th_ssg1$def$img)[top3last1],
                    v = unlist(th_ssg1$def$val)[top3last1],
                    r = unlist(th_ssg1$def$rnk)[top3last1]
                    )
    cur_ls1 <- append(cur_ls1, list(cur_ls2))
  }########for i
  cur_ls2 <- list(cur = cur_ls1, ref = shi_ls0)
  cur_ls2_json <- toJSON(cur_ls2, auto_unbox = TRUE, pretty= FALSE )
  cur_ls2_file <- paste0(pr2cur_dir, th_lnk, '.json')
  write(cur_ls2_json, cur_ls2_file)  
################
}#######for h
print(cur_ls2_file)

###############################
cur_ls0 <- NULL
#########info.json cur make
for(h in 1:length(path_ls2$refs)){ ####for h
  #h <- 1
  th_lsh <- path_ls2$refs[[h]]
  if(th_lsh$params$nam == '主要'){
    th_cat1 <- 'Z'
    th_town <- 'category'
    th_nam  <-  '主要'
  }else{
    th_cat1 <- cats1$alpha[which(cats1$name == th_lsh$params$nam)]
    th_town <- cats1$link[which(cats1$name == th_lsh$params$nam)]
    th_nam <-  cats1$name[which(cats1$name == th_lsh$params$nam)]
  }
  th_lnk <- th_lsh$params$town
  th_nam <- th_lsh$params$nam
  th_urli <- th_lsh$params$url
  cur_ls1 <- NULL
  ###################################
  for(i in 1:length(th_urli)){###for i
    #i <- 1
    th_urlj <- th_urli[i]
    th_ssg1 <- fromJSON(txt = paste0(pr2json2_dir, th_urlj, "_ssg.json"), simplifyVector = FALSE)
    th_data <- th_ssg1$tab[[1]]$data
    th_data_names <- unlist(lapply(th_data, function(x){return(x$s[[1]])}))
    names(th_data) <- th_data_names
    # cur_ls2 <- list(u = th_urlj, 
    #                 y = th_ssg1$def$tmx, 
    #                 n = th_ssg1$def$ut1, 
    #                 d = th_ssg1$def$tl1,
    #                 #m = th_nm2,
    #                 #l = th_lnk,
    #                 #a = th_nam,
    #                 i = unlist(th_ssg1$def$img)[top3last1],
    #                 v = unlist(th_ssg1$def$val)[top3last1],
    #                 r = unlist(th_ssg1$def$rnk)[top3last1]
    #                 )
    th_data$url <- th_urlj
    th_data$tmx <- th_ssg1$def$tmx
    th_data$ut1 <- th_ssg1$def$ut2
    th_data$tl1 <- th_ssg1$def$tl1
    cur_ls1 <- append(cur_ls1, list(th_data))
  }########for i
  cur_ls00 <- list(alp = th_cat1, town = th_town, th_nam = th_nam,  cur = cur_ls1)
  cur_ls0 <- append(cur_ls0, list(cur_ls00))
}##########for h
################


# ################
# ############# for h
# info_ls2 <- NULL
# for(h in 1:length(shi_ls0)){
#   #h <- 1
#   #h <- 417
#   th_td1 <- shi_ls0[[h]]
#   th_sq1 <- th_td1$jis
#   info_ls2 <- NULL
#   #############
#   for(i in 1:length(cur_ls0)){####for i
#     #i <- 1
#     cur_ls11 <- cur_ls0[[i]]
#     cur_ls1 <- cur_ls11$cur
#     info_ls1 <- NULL
#     ###########  for j
#     for(j in 1:length(cur_ls1)){
#       #j <- 1
#       th_cur1 <- cur_ls1[[j]]
#       th_cur2 <- th_cur1[[th_sq1]]
#       info_ls0 <- list(
#           u = th_cur1$url,
#           n = th_cur1$tl1,
#           r = th_cur2$r,
#           v = th_cur2$v[[1]],
#           t = th_cur1$ut1,
#           i = th_cur1$tmx,
#           c1 = th_cat1
#         )
#       if(is.null(info_ls0$r)) next
#       info_ls1 <- append(info_ls1, list(info_ls0))
#     }#######for j
#     info_ls22 <- list(alp = cur_ls11$alp, town = cur_ls11$town, nam = cur_ls11$th_nam, cur = info_ls1)
#     info_ls2 <- append(info_ls2, list(info_ls22))
#   }#########for i
# ##############
# info_ls2_json <- toJSON(info_ls2, auto_unbox = TRUE, pretty= FALSE )
# info_ls2_file <- paste0(pr2info_dir, th_sq1, '.json')
# write(info_ls2_json, info_ls2_file)  
# }########for h

################
############# for h
for(h in 1:length(shi_ls0)){
  #h <- 1
  #h <- 417
  th_td1 <- shi_ls0[[h]]
  th_sq1 <- th_td1$jis
  info_ls2 <- NULL
  info_cats <- c()
  info_ls1 <- NULL
  #############
  for(i in 1:length(cur_ls0)){####for i
    #i <- 1
    cur_ls11 <- cur_ls0[[i]]
    cur_ls1 <- cur_ls11$cur
    ###########  for j
    for(j in 1:length(cur_ls1)){
      #j <- 1
      th_cur1 <- cur_ls1[[j]]
      th_cur2 <- th_cur1[[th_sq1]]
      info_ls0 <- list(
          s = list(th_cur1$tl1, cur_ls11$th_nam),
          v = th_cur2$v[[1]], 
          r = list(th_cur2$r, th_cur1$url),
          y = th_cur1$tmx
        )
      if(is.null(info_ls0$r)) next
      info_cats <- c(info_cats, cur_ls11$th_nam)
      info_ls1 <- append(info_ls1, list(info_ls0))
    }#######for j
    # info_ls22 <- list(alp = cur_ls11$alp, town = cur_ls11$town, nam = cur_ls11$th_nam, cur = info_ls1)
    # info_ls2 <- append(info_ls2, list(info_ls22))
  }#########for i
##############
info_ls2 <- list(columns = list(
                  list(Header = '統計分類',    accessor = 's'),
                  # list(Header = '都道府県', accessor = 'p'),
                  list(Header = '値', accessor = 'v'),
                  list(Header = '順位', accessor = 'r'),
                  list(Header = '年度',   accessor = 'y')
                ),
                data = info_ls1,
                category = unique(info_cats)
  )
info_ls2_json <- toJSON(info_ls2, auto_unbox = TRUE, pretty= FALSE )
info_ls2_file <- paste0(pr2inf2_dir, th_sq1, '.json')
write(info_ls2_json, info_ls2_file)  
}########for h
#####################
#############react-selectで線グラフの項目をどんどん追加できるようにする。　5000病院まで、2000市区町村まで、200国まで！！　目標！
